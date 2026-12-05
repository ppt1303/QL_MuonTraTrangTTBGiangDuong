from datetime import date
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from core.deps import require_admin, require_staff
from core.utils import extract_sql_error, format_date_iso, generate_next_code
from db.database import get_db
from models.tkb import TKBCreateRequest, TKBUpdateRequest

router = APIRouter(prefix="/api/tkb", tags=["Schedule (TKB)"])

_ALLOWED_BUOI = {"Sáng", "Chiều", "Tối"}


def _serialize_tkb_row(r) -> Dict[str, Any]:
    return {
        "id": r.MaTKB,
        "MaTKB": r.MaTKB,
        "MaLop": r.MaLop,
        "MaPhong": r.MaPhong,
        "Ngay": format_date_iso(r.Ngay),
        "Buoi": r.Buoi,
        "GioHoc": r.GioHoc,
        "TenMon": r.TenMon,
    }


def _ensure_lop_and_phong(db: Session, ma_lop: str, ma_phong: str, ten_lop: Optional[str] = None) -> None:
    lop_exists = db.execute(
        text("SELECT 1 FROM Lop WHERE MaLop = :ma_lop"),
        {"ma_lop": ma_lop},
    ).fetchone()
    if not lop_exists:
        db.execute(
            text("INSERT INTO Lop (MaLop, TenLop) VALUES (:ma_lop, :ten_lop)"),
            {"ma_lop": ma_lop, "ten_lop": (ten_lop or ma_lop).strip()},
        )

    phong_exists = db.execute(
        text("SELECT 1 FROM Phong WHERE MaPhong = :ma_phong"),
        {"ma_phong": ma_phong},
    ).fetchone()
    if not phong_exists:
        db.execute(
            text(
                """
                INSERT INTO Phong (MaPhong, TenPhong, ToaNha)
                VALUES (:ma_phong, :ten_phong, N'Giảng đường H3')
                """
            ),
            {"ma_phong": ma_phong, "ten_phong": f"Phòng học {ma_phong}"},
        )


@router.get("/match")
def match_tkb(
    maLop: Optional[str] = Query(default=None),
    maPhong: Optional[str] = Query(default=None),
    ngay: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    clean_lop = (maLop or "").strip().upper()
    clean_phong = (maPhong or "").strip().upper()
    clean_ngay = (ngay or "").strip()

    if not clean_lop:
        return {"matched": False, "exactMatches": [], "classSchedules": []}

    params: Dict[str, Any] = {"ma_lop": clean_lop}
    date_clause = ""
    if clean_ngay:
        try:
            date.fromisoformat(clean_ngay)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Định dạng ngày không hợp lệ (YYYY-MM-DD).",
            ) from exc
        date_clause = " AND Ngay = :ngay"
        params["ngay"] = clean_ngay

    rows = db.execute(
        text(
            f"""
            SELECT MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon
            FROM TKB
            WHERE MaLop = :ma_lop {date_clause}
            ORDER BY Ngay DESC, GioHoc ASC
            """
        ),
        params,
    ).fetchall()

    # Fallback to general class schedules if today's specific date has no entry yet
    if not rows and clean_ngay:
        rows = db.execute(
            text(
                """
                SELECT MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon
                FROM TKB
                WHERE MaLop = :ma_lop
                ORDER BY ABS(DATEDIFF(day, Ngay, CAST(:ngay AS DATE))) ASC, GioHoc ASC
                """
            ),
            params,
        ).fetchall()

    class_schedules = [_serialize_tkb_row(r) for r in rows]
    exact_matches = (
        [item for item in class_schedules if item["MaPhong"].upper() == clean_phong]
        if clean_phong
        else []
    )

    return {
        "matched": bool(clean_phong and exact_matches),
        "exactMatches": exact_matches,
        "classSchedules": class_schedules,
    }


@router.get("")
def list_tkb(
    maLop: Optional[str] = Query(default=None),
    ngay: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    conditions = ["1 = 1"]
    params: Dict[str, Any] = {}

    if maLop and maLop.upper() != "ALL":
        conditions.append("MaLop = :ma_lop")
        params["ma_lop"] = maLop.strip().upper()

    if ngay and ngay.strip():
        conditions.append("Ngay = :ngay")
        params["ngay"] = ngay.strip()

    where_sql = " AND ".join(conditions)
    rows = db.execute(
        text(
            f"""
            SELECT MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon
            FROM TKB
            WHERE {where_sql}
            ORDER BY Ngay ASC, GioHoc ASC
            """
        ),
        params,
    ).fetchall()

    return [_serialize_tkb_row(r) for r in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_tkb(
    body: TKBCreateRequest,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ma_lop = body.maLop.strip().upper()
    ma_phong = body.maPhong.strip().upper()
    ngay_str = body.ngay.strip()
    buoi = body.buoi.strip()
    gio_hoc = body.gioHoc.strip()
    ten_mon = body.tenMon.strip()

    if not ma_lop or not ma_phong or not ngay_str or not buoi or not gio_hoc or not ten_mon:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập đầy đủ Môn học, Lớp, Phòng, Ngày, Buổi và Giờ học.",
        )

    if buoi not in _ALLOWED_BUOI:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Buổi học phải là Sáng, Chiều hoặc Tối.",
        )

    try:
        date.fromisoformat(ngay_str)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Định dạng ngày học không hợp lệ (YYYY-MM-DD).",
        ) from exc

    dup = db.execute(
        text(
            """
            SELECT 1 FROM TKB
            WHERE MaLop = :ma_lop AND MaPhong = :ma_phong
              AND Ngay = :ngay AND Buoi = :buoi AND GioHoc = :gio_hoc
            """
        ),
        {
            "ma_lop": ma_lop,
            "ma_phong": ma_phong,
            "ngay": ngay_str,
            "buoi": buoi,
            "gio_hoc": gio_hoc,
        },
    ).fetchone()
    if dup:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Lịch học này đã tồn tại trong thời khóa biểu.",
        )

    try:
        _ensure_lop_and_phong(db, ma_lop, ma_phong, body.tenLop)
        ma_tkb = generate_next_code(db, "TKB", "MaTKB", "TKB")
        db.execute(
            text(
                """
                INSERT INTO TKB (MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon)
                VALUES (:ma_tkb, :ma_lop, :ma_phong, :ngay, :buoi, :gio_hoc, :ten_mon)
                """
            ),
            {
                "ma_tkb": ma_tkb,
                "ma_lop": ma_lop,
                "ma_phong": ma_phong,
                "ngay": ngay_str,
                "buoi": buoi,
                "gio_hoc": gio_hoc,
                "ten_mon": ten_mon,
            },
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể lưu lịch học mới."),
        ) from exc

    return {
        "id": ma_tkb,
        "MaTKB": ma_tkb,
        "MaLop": ma_lop,
        "MaPhong": ma_phong,
        "Ngay": ngay_str,
        "Buoi": buoi,
        "GioHoc": gio_hoc,
        "TenMon": ten_mon,
    }


@router.put("/{maTKB}")
def update_tkb(
    maTKB: str,
    body: TKBUpdateRequest,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    clean_id = maTKB.strip().upper()
    existing = db.execute(
        text("SELECT MaTKB FROM TKB WHERE MaTKB = :ma_tkb"),
        {"ma_tkb": clean_id},
    ).fetchone()
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy lịch học {clean_id}.",
        )

    ma_lop = body.maLop.strip().upper()
    ma_phong = body.maPhong.strip().upper()
    ngay_str = body.ngay.strip()
    buoi = body.buoi.strip()
    gio_hoc = body.gioHoc.strip()
    ten_mon = body.tenMon.strip()

    if not ma_lop or not ma_phong or not ngay_str or not buoi or not gio_hoc or not ten_mon:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập đầy đủ Môn học, Lớp, Phòng, Ngày, Buổi và Giờ học.",
        )

    if buoi not in _ALLOWED_BUOI:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Buổi học phải là Sáng, Chiều hoặc Tối.",
        )

    try:
        date.fromisoformat(ngay_str)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Định dạng ngày học không hợp lệ (YYYY-MM-DD).",
        ) from exc

    dup = db.execute(
        text(
            """
            SELECT 1 FROM TKB
            WHERE MaTKB <> :ma_tkb
              AND MaLop = :ma_lop AND MaPhong = :ma_phong
              AND Ngay = :ngay AND Buoi = :buoi AND GioHoc = :gio_hoc
            """
        ),
        {
            "ma_tkb": clean_id,
            "ma_lop": ma_lop,
            "ma_phong": ma_phong,
            "ngay": ngay_str,
            "buoi": buoi,
            "gio_hoc": gio_hoc,
        },
    ).fetchone()
    if dup:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Lịch học trùng lặp đã tồn tại trong thời khóa biểu.",
        )

    try:
        _ensure_lop_and_phong(db, ma_lop, ma_phong)
        db.execute(
            text(
                """
                UPDATE TKB
                SET MaLop = :ma_lop,
                    MaPhong = :ma_phong,
                    Ngay = :ngay,
                    Buoi = :buoi,
                    GioHoc = :gio_hoc,
                    TenMon = :ten_mon
                WHERE MaTKB = :ma_tkb
                """
            ),
            {
                "ma_tkb": clean_id,
                "ma_lop": ma_lop,
                "ma_phong": ma_phong,
                "ngay": ngay_str,
                "buoi": buoi,
                "gio_hoc": gio_hoc,
                "ten_mon": ten_mon,
            },
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể cập nhật lịch học."),
        ) from exc

    return {
        "id": clean_id,
        "MaTKB": clean_id,
        "MaLop": ma_lop,
        "MaPhong": ma_phong,
        "Ngay": ngay_str,
        "Buoi": buoi,
        "GioHoc": gio_hoc,
        "TenMon": ten_mon,
    }


@router.delete("/{maTKB}")
def delete_tkb(
    maTKB: str,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    clean_id = maTKB.strip().upper()
    existing = db.execute(
        text("SELECT MaTKB FROM TKB WHERE MaTKB = :ma_tkb"),
        {"ma_tkb": clean_id},
    ).fetchone()
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy lịch học {clean_id}.",
        )

    db.execute(text("DELETE FROM TKB WHERE MaTKB = :ma_tkb"), {"ma_tkb": clean_id})
    db.commit()
    return {"message": f"Đã xóa lịch học {clean_id}."}

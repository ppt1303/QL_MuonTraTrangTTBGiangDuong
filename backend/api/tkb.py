from datetime import date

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


def _serialize_tkb_row(r) -> dict:
    return {**r._mapping, "id": r.MaTKB, "Ngay": format_date_iso(r.Ngay)}


def _validate_tkb(body: TKBUpdateRequest) -> dict:
    data = {
        "ma_lop": body.maLop.strip().upper(),
        "ma_phong": body.maPhong.strip().upper(),
        "ngay": body.ngay.strip(),
        "buoi": body.buoi.strip(),
        "gio_hoc": body.gioHoc.strip(),
        "ten_mon": body.tenMon.strip(),
    }
    if not all(data.values()):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vui lòng nhập đầy đủ Môn học, Lớp, Phòng, Ngày, Buổi và Giờ học.")
    if data["buoi"] not in _ALLOWED_BUOI:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Buổi học phải là Sáng, Chiều hoặc Tối.")
    try:
        date.fromisoformat(data["ngay"])
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Định dạng ngày học không hợp lệ (YYYY-MM-DD).") from exc
    return data


def _ensure_unique_tkb(db: Session, data: dict, exclude_id: str | None = None) -> None:
    params = {k: data[k] for k in ("ma_lop", "ma_phong", "ngay", "buoi", "gio_hoc")}
    excl = ""
    if exclude_id:
        excl = "MaTKB <> :ma_tkb AND "
        params["ma_tkb"] = exclude_id
    dup = db.execute(
        text(f"SELECT 1 FROM TKB WHERE {excl}MaLop=:ma_lop AND MaPhong=:ma_phong AND Ngay=:ngay AND Buoi=:buoi AND GioHoc=:gio_hoc"),
        params,
    ).fetchone()
    if dup:
        msg = "Lịch học trùng lặp đã tồn tại trong thời khóa biểu." if exclude_id else "Lịch học này đã tồn tại trong thời khóa biểu."
        raise HTTPException(status.HTTP_400_BAD_REQUEST, msg)


def _ensure_lop_and_phong(db: Session, ma_lop: str, ma_phong: str, ten_lop: str | None = None) -> None:
    if not db.execute(text("SELECT 1 FROM Lop WHERE MaLop = :ma_lop"), {"ma_lop": ma_lop}).fetchone():
        db.execute(
            text("INSERT INTO Lop (MaLop, TenLop) VALUES (:ma_lop, :ten_lop)"),
            {"ma_lop": ma_lop, "ten_lop": (ten_lop or ma_lop).strip()},
        )
    if not db.execute(text("SELECT 1 FROM Phong WHERE MaPhong = :ma_phong"), {"ma_phong": ma_phong}).fetchone():
        db.execute(
            text("INSERT INTO Phong (MaPhong, TenPhong, ToaNha) VALUES (:ma_phong, :ten_phong, N'Giảng đường H3')"),
            {"ma_phong": ma_phong, "ten_phong": f"Phòng học {ma_phong}"},
        )


def _tkb_payload(ma_tkb: str, data: dict) -> dict:
    return {
        "id": ma_tkb,
        "MaTKB": ma_tkb,
        "MaLop": data["ma_lop"],
        "MaPhong": data["ma_phong"],
        "Ngay": data["ngay"],
        "Buoi": data["buoi"],
        "GioHoc": data["gio_hoc"],
        "TenMon": data["ten_mon"],
    }


@router.get("/match")
def match_tkb(
    maLop: str | None = Query(default=None),
    maPhong: str | None = Query(default=None),
    ngay: str | None = Query(default=None),
    _: dict = Depends(require_staff),
    db: Session = Depends(get_db),
):
    clean_lop = (maLop or "").strip().upper()
    clean_phong = (maPhong or "").strip().upper()
    clean_ngay = (ngay or "").strip()
    if not clean_lop:
        return {"matched": False, "exactMatches": [], "classSchedules": []}

    params = {"ma_lop": clean_lop}
    date_clause = ""
    if clean_ngay:
        try:
            date.fromisoformat(clean_ngay)
        except ValueError as exc:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Định dạng ngày không hợp lệ (YYYY-MM-DD).") from exc
        date_clause = " AND Ngay = :ngay"
        params["ngay"] = clean_ngay

    rows = db.execute(
        text(f"SELECT MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon FROM TKB WHERE MaLop = :ma_lop {date_clause} ORDER BY Ngay DESC, GioHoc ASC"),
        params,
    ).fetchall()
    # Fallback to general class schedules if today's specific date has no entry yet
    if not rows and clean_ngay:
        rows = db.execute(
            text("SELECT MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon FROM TKB WHERE MaLop = :ma_lop ORDER BY ABS(DATEDIFF(day, Ngay, CAST(:ngay AS DATE))) ASC, GioHoc ASC"),
            params,
        ).fetchall()

    schedules = [_serialize_tkb_row(r) for r in rows]
    exact = [s for s in schedules if s["MaPhong"].upper() == clean_phong] if clean_phong else []
    return {"matched": bool(clean_phong and exact), "exactMatches": exact, "classSchedules": schedules}


@router.get("")
def list_tkb(
    maLop: str | None = Query(default=None),
    ngay: str | None = Query(default=None),
    _: dict = Depends(require_admin),
    db: Session = Depends(get_db),
):
    conditions, params = ["1 = 1"], {}
    if maLop and maLop.upper() != "ALL":
        conditions.append("MaLop = :ma_lop")
        params["ma_lop"] = maLop.strip().upper()
    if ngay and ngay.strip():
        conditions.append("Ngay = :ngay")
        params["ngay"] = ngay.strip()

    rows = db.execute(
        text(f"SELECT MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon FROM TKB WHERE {' AND '.join(conditions)} ORDER BY Ngay ASC, GioHoc ASC"),
        params,
    ).fetchall()
    return [_serialize_tkb_row(r) for r in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_tkb(body: TKBCreateRequest, _: dict = Depends(require_admin), db: Session = Depends(get_db)):
    data = _validate_tkb(body)
    _ensure_unique_tkb(db, data)
    try:
        _ensure_lop_and_phong(db, data["ma_lop"], data["ma_phong"], body.tenLop)
        ma_tkb = generate_next_code(db, "TKB", "MaTKB", "TKB")
        db.execute(
            text("INSERT INTO TKB (MaTKB, MaLop, MaPhong, Ngay, Buoi, GioHoc, TenMon) VALUES (:ma_tkb, :ma_lop, :ma_phong, :ngay, :buoi, :gio_hoc, :ten_mon)"),
            {**data, "ma_tkb": ma_tkb},
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, extract_sql_error(exc, "Không thể lưu lịch học mới.")) from exc
    return _tkb_payload(ma_tkb, data)


@router.put("/{maTKB}")
def update_tkb(maTKB: str, body: TKBUpdateRequest, _: dict = Depends(require_admin), db: Session = Depends(get_db)):
    clean_id = maTKB.strip().upper()
    if not db.execute(text("SELECT 1 FROM TKB WHERE MaTKB = :ma_tkb"), {"ma_tkb": clean_id}).fetchone():
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Không tìm thấy lịch học {clean_id}.")
    data = _validate_tkb(body)
    _ensure_unique_tkb(db, data, exclude_id=clean_id)
    try:
        _ensure_lop_and_phong(db, data["ma_lop"], data["ma_phong"])
        db.execute(
            text("UPDATE TKB SET MaLop=:ma_lop, MaPhong=:ma_phong, Ngay=:ngay, Buoi=:buoi, GioHoc=:gio_hoc, TenMon=:ten_mon WHERE MaTKB=:ma_tkb"),
            {**data, "ma_tkb": clean_id},
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, extract_sql_error(exc, "Không thể cập nhật lịch học.")) from exc
    return _tkb_payload(clean_id, data)


@router.delete("/{maTKB}")
def delete_tkb(maTKB: str, _: dict = Depends(require_admin), db: Session = Depends(get_db)):
    clean_id = maTKB.strip().upper()
    if not db.execute(text("SELECT 1 FROM TKB WHERE MaTKB = :ma_tkb"), {"ma_tkb": clean_id}).fetchone():
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Không tìm thấy lịch học {clean_id}.")
    db.execute(text("DELETE FROM TKB WHERE MaTKB = :ma_tkb"), {"ma_tkb": clean_id})
    db.commit()
    return {"message": f"Đã xóa lịch học {clean_id}."}

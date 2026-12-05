from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from core.deps import get_current_user, require_admin
from core.utils import extract_sql_error
from db.database import get_db
from models.equipment import CreateCategoryRequest, CreateEquipmentRequest

router = APIRouter(prefix="/api", tags=["Equipment & Categories"])

_ALLOWED_INIT_STATUSES = {"Sẵn sàng", "Đang bảo trì", "Hỏng", "Mất"}


@router.get("/categories")
def list_categories(
    _: Dict[str, Any] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT l.MaLoai, l.TenLoai, COUNT(tb.MaTB) AS SoLuongThietBi
            FROM Loai l
            LEFT JOIN ThietBi tb ON l.MaLoai = tb.MaLoai
            GROUP BY l.MaLoai, l.TenLoai
            ORDER BY l.MaLoai ASC
            """
        )
    ).fetchall()

    return [
        {
            "MaLoai": r.MaLoai,
            "TenLoai": r.TenLoai,
            "SoLuongThietBi": int(r.SoLuongThietBi or 0),
        }
        for r in rows
    ]


@router.post("/categories", status_code=status.HTTP_201_CREATED)
def create_category(
    body: CreateCategoryRequest,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ma_loai = body.maLoai.strip().upper()
    ten_loai = body.tenLoai.strip()

    if not ma_loai or not ten_loai:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập đầy đủ Mã loại và Tên loại thiết bị.",
        )

    exists = db.execute(
        text("SELECT 1 FROM Loai WHERE MaLoai = :ma_loai"),
        {"ma_loai": ma_loai},
    ).fetchone()
    if exists:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Mã loại {ma_loai} đã tồn tại.",
        )

    try:
        db.execute(
            text("INSERT INTO Loai (MaLoai, TenLoai) VALUES (:ma_loai, :ten_loai)"),
            {"ma_loai": ma_loai, "ten_loai": ten_loai},
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể thêm loại thiết bị."),
        ) from exc

    return {"MaLoai": ma_loai, "TenLoai": ten_loai, "SoLuongThietBi": 0}


@router.delete("/categories/{maLoai}")
def delete_category(
    maLoai: str,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    clean_ma = maLoai.strip().upper()
    row = db.execute(
        text("SELECT MaLoai FROM Loai WHERE MaLoai = :ma_loai"),
        {"ma_loai": clean_ma},
    ).fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy loại thiết bị {clean_ma}.",
        )

    in_use = db.execute(
        text("SELECT COUNT(*) AS cnt FROM ThietBi WHERE MaLoai = :ma_loai"),
        {"ma_loai": clean_ma},
    ).fetchone()
    if in_use and int(in_use.cnt or 0) > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Không thể xóa loại {clean_ma} vì đang có thiết bị thuộc loại này.",
        )

    db.execute(text("DELETE FROM Loai WHERE MaLoai = :ma_loai"), {"ma_loai": clean_ma})
    db.commit()
    return {"message": f"Đã xóa loại thiết bị {clean_ma}."}


@router.get("/equipment")
def list_equipment(
    maLoai: Optional[str] = Query(default=None),
    trangThai: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    conditions = ["1 = 1"]
    params: Dict[str, Any] = {}

    if maLoai and maLoai.upper() != "ALL":
        conditions.append("tb.MaLoai = :ma_loai")
        params["ma_loai"] = maLoai.strip().upper()

    if trangThai and trangThai.upper() != "ALL":
        conditions.append("tb.TrangThai = :trang_thai")
        params["trang_thai"] = trangThai.strip()

    if q and q.strip():
        conditions.append("(tb.MaTB LIKE :kw OR tb.TenTB LIKE :kw)")
        params["kw"] = f"%{q.strip()}%"

    where_sql = " AND ".join(conditions)
    rows = db.execute(
        text(
            f"""
            SELECT tb.MaTB, tb.TenTB, tb.MaLoai, l.TenLoai, tb.TrangThai, tb.TinhTrang
            FROM ThietBi tb
            JOIN Loai l ON tb.MaLoai = l.MaLoai
            WHERE {where_sql}
            ORDER BY
                CASE tb.TrangThai
                    WHEN N'Sẵn sàng' THEN 1
                    WHEN N'Đang mượn' THEN 2
                    WHEN N'Hỏng' THEN 3
                    WHEN N'Đang bảo trì' THEN 4
                    WHEN N'Mất' THEN 5
                    ELSE 99
                END ASC,
                tb.MaTB ASC
            """
        ),
        params,
    ).fetchall()

    return [
        {
            "MaTB": r.MaTB,
            "TenTB": r.TenTB,
            "MaLoai": r.MaLoai,
            "TenLoai": r.TenLoai,
            "TrangThai": r.TrangThai,
            "TinhTrang": r.TinhTrang or "",
        }
        for r in rows
    ]


@router.post("/equipment", status_code=status.HTTP_201_CREATED)
def create_equipment(
    body: CreateEquipmentRequest,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    ma_tb = body.maTB.strip().upper()
    ten_tb = body.tenTB.strip()
    ma_loai = body.maLoai.strip().upper()
    trang_thai = body.trangThai.strip()
    tinh_trang = (body.tinhTrang or "").strip() or "Bình thường"

    if not ma_tb or not ten_tb or not ma_loai:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập đầy đủ Mã thiết bị, Tên và Loại thiết bị.",
        )

    if trang_thai not in _ALLOWED_INIT_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trạng thái khởi tạo thiết bị không hợp lệ.",
        )

    loai_row = db.execute(
        text("SELECT TenLoai FROM Loai WHERE MaLoai = :ma_loai"),
        {"ma_loai": ma_loai},
    ).fetchone()
    if not loai_row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Loại thiết bị {ma_loai} không tồn tại.",
        )

    dup = db.execute(
        text("SELECT 1 FROM ThietBi WHERE MaTB = :ma_tb"),
        {"ma_tb": ma_tb},
    ).fetchone()
    if dup:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Mã thiết bị {ma_tb} đã tồn tại.",
        )

    try:
        db.execute(
            text(
                """
                INSERT INTO ThietBi (MaTB, MaLoai, TenTB, TrangThai, TinhTrang)
                VALUES (:ma_tb, :ma_loai, :ten_tb, :trang_thai, :tinh_trang)
                """
            ),
            {
                "ma_tb": ma_tb,
                "ma_loai": ma_loai,
                "ten_tb": ten_tb,
                "trang_thai": trang_thai,
                "tinh_trang": tinh_trang,
            },
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể lưu trang thiết bị."),
        ) from exc

    return {
        "MaTB": ma_tb,
        "TenTB": ten_tb,
        "MaLoai": ma_loai,
        "TenLoai": loai_row.TenLoai,
        "TrangThai": trang_thai,
        "TinhTrang": tinh_trang,
    }


@router.delete("/equipment/{maTB}")
def delete_equipment(
    maTB: str,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    clean_ma = maTB.strip().upper()
    row = db.execute(
        text("SELECT MaTB, TrangThai FROM ThietBi WHERE MaTB = :ma_tb"),
        {"ma_tb": clean_ma},
    ).fetchone()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy thiết bị {clean_ma}.",
        )

    if row.TrangThai == "Đang mượn":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Không thể xóa thiết bị {clean_ma} đang ở trạng thái Đang mượn.",
        )

    has_history = db.execute(
        text(
            """
            SELECT 1 FROM ChiTietYeuCau WHERE MaTB = :ma_tb
            UNION ALL
            SELECT 1 FROM DoiThietBi WHERE MaTB_Cu = :ma_tb OR MaTB_Moi = :ma_tb
            """
        ),
        {"ma_tb": clean_ma},
    ).fetchone()
    if has_history:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Thiết bị {clean_ma} đã phát sinh lịch sử mượn/đổi nên không thể xóa khỏi danh mục.",
        )

    db.execute(text("DELETE FROM ThietBi WHERE MaTB = :ma_tb"), {"ma_tb": clean_ma})
    db.commit()
    return {"message": f"Đã xóa thiết bị {clean_ma} khỏi danh mục."}

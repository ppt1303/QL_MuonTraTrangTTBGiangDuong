from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from core.deps import require_staff
from core.utils import extract_sql_error, format_dt, generate_next_code
from db.database import get_db
from models.logs import CreateLogRequest

router = APIRouter(prefix="/api/logs", tags=["Shift Logs"])


@router.get("")
def list_logs(
    _: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT nk.MaNK, nk.MaNV, nv.Ten AS TenNV, nk.ThoiGian, nk.NoiDung
            FROM NhatKy nk
            JOIN NhanVien nv ON nk.MaNV = nv.MaNV
            ORDER BY nk.ThoiGian DESC, nk.MaNK DESC
            """
        )
    ).fetchall()

    return [
        {
            "MaNK": r.MaNK,
            "MaNV": r.MaNV,
            "TenNV": r.TenNV,
            "ThoiGian": format_dt(r.ThoiGian),
            "NoiDung": r.NoiDung,
        }
        for r in rows
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_log(
    body: CreateLogRequest,
    current_user: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    noi_dung = body.noiDung.strip()
    if not noi_dung:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập nội dung nhật ký ca trực.",
        )

    try:
        ma_nk = generate_next_code(db, "NhatKy", "MaNK", "NK")
        inserted = db.execute(
            text(
                """
                INSERT INTO NhatKy (MaNK, MaNV, ThoiGian, NoiDung)
                OUTPUT INSERTED.ThoiGian
                VALUES (:ma_nk, :ma_nv, GETDATE(), :noi_dung)
                """
            ),
            {
                "ma_nk": ma_nk,
                "ma_nv": current_user["MaNV"],
                "noi_dung": noi_dung,
            },
        ).fetchone()
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể lưu nhật ký ca trực."),
        ) from exc

    return {
        "MaNK": ma_nk,
        "MaNV": current_user["MaNV"],
        "TenNV": current_user["Ten"],
        "ThoiGian": format_dt(inserted.ThoiGian if inserted else None),
        "NoiDung": noi_dung,
    }

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from core.deps import get_current_user, require_admin, require_staff
from core.utils import extract_sql_error, format_dt, generate_next_code
from db.database import get_db
from models.incidents import CreateIncidentRequest, ResolveIncidentRequest

router = APIRouter(prefix="/api/incidents", tags=["Incidents"])

_ALLOWED_REPORT_STATUS = {"Hỏng", "Mất"}
_ALLOWED_RESOLVE_STATUS = {"Sẵn sàng", "Đang bảo trì", "Hỏng", "Mất"}


@router.get("")
def list_incidents(
    trangThai: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    params: Dict[str, Any] = {}
    where_clause = ""
    if trangThai and trangThai.upper() != "ALL":
        where_clause = "WHERE sc.TrangThaiXuLy = :trang_thai"
        params["trang_thai"] = trangThai.strip()

    rows = db.execute(
        text(
            f"""
            SELECT
                sc.MaSC,
                sc.MaYC,
                sc.MaTB,
                tb.TenTB,
                tb.TrangThai AS TrangThaiTB,
                yc.MaPhong,
                sc.ThoiGian,
                sc.NDSuCo,
                sc.XuLy,
                sc.TrangThaiXuLy
            FROM SuCo sc
            JOIN ThietBi tb ON sc.MaTB = tb.MaTB
            JOIN YeuCau yc ON sc.MaYC = yc.MaYC
            {where_clause}
            ORDER BY sc.ThoiGian DESC, sc.MaSC DESC
            """
        ),
        params,
    ).fetchall()

    return [
        {
            "MaSC": r.MaSC,
            "MaYC": r.MaYC,
            "MaTB": r.MaTB,
            "TenTB": r.TenTB,
            "TrangThaiTB": r.TrangThaiTB,
            "MaPhong": r.MaPhong,
            "ThoiGian": format_dt(r.ThoiGian),
            "NDSuCo": r.NDSuCo,
            "XuLy": r.XuLy or "",
            "TrangThaiXuLy": r.TrangThaiXuLy,
        }
        for r in rows
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_incident(
    body: CreateIncidentRequest,
    current_user: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    ma_yc = body.maYC.strip().upper()
    ma_tb = body.maTB.strip().upper()
    nd_su_co = body.ndSuCo.strip()
    tt_tb = body.trangThaiTB.strip()

    if not ma_yc or not ma_tb or not nd_su_co:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng chọn phiếu/thiết bị và nhập nội dung sự cố.",
        )

    if tt_tb not in _ALLOWED_REPORT_STATUS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trạng thái thiết bị khi báo cáo sự cố phải là Hỏng hoặc Mất.",
        )

    ct_row = db.execute(
        text("SELECT TrangThai FROM ChiTietYeuCau WHERE MaYC = :ma_yc AND MaTB = :ma_tb"),
        {"ma_yc": ma_yc, "ma_tb": ma_tb},
    ).fetchone()
    if not ct_row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy thiết bị {ma_tb} trong phiếu mượn {ma_yc}.",
        )

    try:
        ma_sc = generate_next_code(db, "SuCo", "MaSC", "SC")
        db.execute(
            text(
                """
                EXEC sp_BaoCaoSuCo
                    @MaSC = :ma_sc,
                    @MaYC = :ma_yc,
                    @MaTB = :ma_tb,
                    @NDSuCo = :nd_su_co,
                    @TrangThaiTB = :tt_tb
                """
            ),
            {
                "ma_sc": ma_sc,
                "ma_yc": ma_yc,
                "ma_tb": ma_tb,
                "nd_su_co": nd_su_co,
                "tt_tb": tt_tb,
            },
        )

        if ct_row.TrangThai == "Đang mượn":
            db.execute(
                text(
                    """
                    UPDATE ChiTietYeuCau
                    SET TrangThai = N'Hỏng/Mất',
                        TGTra = GETDATE(),
                        MaNV_NhanTra = :ma_nv
                    WHERE MaYC = :ma_yc AND MaTB = :ma_tb AND TrangThai = N'Đang mượn'
                    """
                ),
                {"ma_nv": current_user["MaNV"], "ma_yc": ma_yc, "ma_tb": ma_tb},
            )

        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể gửi báo cáo sự cố."),
        ) from exc

    return {
        "MaSC": ma_sc,
        "MaYC": ma_yc,
        "MaTB": ma_tb,
        "TrangThaiTB": tt_tb,
        "TrangThaiXuLy": "Chưa xử lý",
        "message": f"Đã gửi báo cáo sự cố {ma_sc} ({ma_tb}).",
    }


@router.patch("/{maSC}/receive")
def receive_incident(
    maSC: str,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    clean_sc = maSC.strip().upper()
    row = db.execute(
        text("SELECT MaSC, MaTB FROM SuCo WHERE MaSC = :ma_sc"),
        {"ma_sc": clean_sc},
    ).fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy sự cố {clean_sc}.",
        )

    try:
        db.execute(
            text("EXEC sp_TiepNhanSuCo @MaSC = :ma_sc"),
            {"ma_sc": clean_sc},
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể tiếp nhận sự cố."),
        ) from exc

    return {
        "MaSC": clean_sc,
        "MaTB": row.MaTB,
        "TrangThaiXuLy": "Đang xử lý",
        "message": f"Đã tiếp nhận sự cố {clean_sc}.",
    }


@router.patch("/{maSC}/resolve")
def resolve_incident(
    maSC: str,
    body: ResolveIncidentRequest,
    _: Dict[str, Any] = Depends(require_admin),
    db: Session = Depends(get_db),
):
    clean_sc = maSC.strip().upper()
    xu_ly = body.xuLy.strip()
    tt_sau = body.trangThaiSauXuLy.strip()

    if not xu_ly:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập nội dung xử lý trước khi hoàn tất.",
        )

    if tt_sau not in _ALLOWED_RESOLVE_STATUS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trạng thái thiết bị sau xử lý không hợp lệ.",
        )

    row = db.execute(
        text("SELECT MaSC, MaTB FROM SuCo WHERE MaSC = :ma_sc"),
        {"ma_sc": clean_sc},
    ).fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Không tìm thấy sự cố {clean_sc}.",
        )

    try:
        db.execute(
            text(
                """
                EXEC sp_GiaiQuyetSuCo
                    @MaSC = :ma_sc,
                    @XuLy = :xu_ly,
                    @TrangThaiSauXuLy = :tt_sau
                """
            ),
            {"ma_sc": clean_sc, "xu_ly": xu_ly, "tt_sau": tt_sau},
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể hoàn tất giải quyết sự cố."),
        ) from exc

    return {
        "MaSC": clean_sc,
        "MaTB": row.MaTB,
        "TrangThaiXuLy": "Đã giải quyết",
        "TrangThaiSauXuLy": tt_sau,
        "message": f"Đã giải quyết sự cố {clean_sc}.",
    }

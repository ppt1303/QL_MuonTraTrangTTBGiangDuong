from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from core.deps import get_current_user, require_staff
from core.utils import extract_sql_error, format_dt, generate_next_code
from db.database import get_db
from models.borrow import (
    CreateBorrowRequest,
    ExchangeEquipmentRequest,
    ReturnEquipmentRequest,
)

router = APIRouter(prefix="/api", tags=["Borrow, Exchange & Return"])

_ALLOWED_EXCHANGE_OLD_STATUS = {"Hỏng", "Đang bảo trì", "Sẵn sàng"}


@router.get("/classes")
def list_classes(
    _: Dict[str, Any] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text("SELECT MaLop, TenLop FROM Lop ORDER BY MaLop ASC")
    ).fetchall()
    return [{"MaLop": r.MaLop, "TenLop": r.TenLop} for r in rows]


@router.get("/rooms")
def list_rooms(
    _: Dict[str, Any] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text("SELECT MaPhong, TenPhong, ToaNha FROM Phong ORDER BY MaPhong ASC")
    ).fetchall()
    return [
        {
            "MaPhong": r.MaPhong,
            "TenPhong": r.TenPhong or r.MaPhong,
            "ToaNha": r.ToaNha or "Giảng đường H3",
        }
        for r in rows
    ]


@router.get("/students/{maHV}")
def get_student_lookup(
    maHV: str,
    _: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    clean_hv = maHV.strip().upper()
    hv = db.execute(
        text(
            """
            SELECT MaHV, Ten, DonVi, SDT, MaLop
            FROM HocVien
            WHERE MaHV = :ma_hv
            """
        ),
        {"ma_hv": clean_hv},
    ).fetchone()

    if not hv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Chưa có hồ sơ học viên {clean_hv}.",
        )

    count_row = db.execute(
        text("SELECT COUNT(*) AS cnt FROM YeuCau WHERE MaHV = :ma_hv"),
        {"ma_hv": clean_hv},
    ).fetchone()

    latest_row = db.execute(
        text(
            """
            SELECT TOP 1 MaYC, MaPhong, TGMuon
            FROM YeuCau
            WHERE MaHV = :ma_hv
            ORDER BY TGMuon DESC, MaYC DESC
            """
        ),
        {"ma_hv": clean_hv},
    ).fetchone()

    active_rows = db.execute(
        text(
            """
            SELECT ct.MaYC, ct.MaTB, tb.TenTB
            FROM ChiTietYeuCau ct
            JOIN YeuCau yc ON ct.MaYC = yc.MaYC
            JOIN ThietBi tb ON ct.MaTB = tb.MaTB
            WHERE yc.MaHV = :ma_hv AND ct.TrangThai = N'Đang mượn'
            ORDER BY ct.MaTB ASC
            """
        ),
        {"ma_hv": clean_hv},
    ).fetchall()

    return {
        "MaHV": hv.MaHV,
        "Ten": hv.Ten,
        "DonVi": hv.DonVi,
        "SDT": hv.SDT,
        "MaLop": hv.MaLop,
        "soLuotDaMuon": int(count_row.cnt or 0),
        "lanMuonGanNhat": (
            {
                "MaYC": latest_row.MaYC,
                "MaPhong": latest_row.MaPhong,
                "TGMuon": format_dt(latest_row.TGMuon),
            }
            if latest_row
            else None
        ),
        "thietBiDangGiu": [
            {"MaYC": r.MaYC, "MaTB": r.MaTB, "TenTB": r.TenTB} for r in active_rows
        ],
    }


@router.post("/borrow-requests", status_code=status.HTTP_201_CREATED)
def create_borrow_request(
    body: CreateBorrowRequest,
    current_user: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    ma_hv = body.maHV.strip().upper()
    ten_hv = (body.ten or "").strip() or None
    ma_lop = (body.maLop or "").strip().upper() or None
    don_vi = (body.donVi or "").strip() or None
    sdt = (body.sdt or "").strip() or None
    ma_phong = body.maPhong.strip().upper()
    ghi_chu = (body.ghiChu or "").strip() or None

    if not ma_hv or not ma_phong:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập Mã học viên và Phòng học.",
        )

    if not body.thietBi:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng chọn ít nhất 1 thiết bị vào phiếu mượn.",
        )

    clean_items = []
    seen_tb = set()
    for item in body.thietBi:
        tb_code = item.maTB.strip().upper()
        if not tb_code:
            continue
        if tb_code in seen_tb:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Thiết bị {tb_code} bị trùng lặp trong phiếu mượn.",
            )
        seen_tb.add(tb_code)
        clean_items.append({"maTB": tb_code, "ghiChu": (item.ghiChu or "").strip() or None})

    if not clean_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Danh sách thiết bị mượn không hợp lệ.",
        )

    phong_row = db.execute(
        text("SELECT 1 FROM Phong WHERE MaPhong = :ma_phong"),
        {"ma_phong": ma_phong},
    ).fetchone()
    if not phong_row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Phòng học {ma_phong} chưa tồn tại trên hệ thống.",
        )

    hv_exists = db.execute(
        text("SELECT MaHV FROM HocVien WHERE MaHV = :ma_hv"),
        {"ma_hv": ma_hv},
    ).fetchone()
    if not hv_exists:
        if not ten_hv or not ma_lop or not don_vi or not sdt:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Học viên mới cần nhập đầy đủ Mã HV, Họ tên, Lớp, Đơn vị và Số điện thoại.",
            )
        lop_row = db.execute(
            text("SELECT 1 FROM Lop WHERE MaLop = :ma_lop"),
            {"ma_lop": ma_lop},
        ).fetchone()
        if not lop_row:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Lớp {ma_lop} chưa tồn tại trên hệ thống.",
            )

    try:
        ma_yc = generate_next_code(db, "YeuCau", "MaYC", "YC")
        db.execute(
            text(
                """
                EXEC sp_TaoPhieuMuon
                    @MaYC = :ma_yc,
                    @MaHV = :ma_hv,
                    @TenHV = :ten_hv,
                    @DonVi = :don_vi,
                    @SDT = :sdt,
                    @MaLop = :ma_lop,
                    @MaNV = :ma_nv,
                    @MaPhong = :ma_phong,
                    @GhiChu = :ghi_chu
                """
            ),
            {
                "ma_yc": ma_yc,
                "ma_hv": ma_hv,
                "ten_hv": ten_hv,
                "don_vi": don_vi,
                "sdt": sdt,
                "ma_lop": ma_lop,
                "ma_nv": current_user["MaNV"],
                "ma_phong": ma_phong,
                "ghi_chu": ghi_chu,
            },
        )

        for item in clean_items:
            db.execute(
                text(
                    """
                    EXEC sp_ThemThietBiMuon
                        @MaYC = :ma_yc,
                        @MaTB = :ma_tb,
                        @GhiChu = :ghi_chu
                    """
                ),
                {
                    "ma_yc": ma_yc,
                    "ma_tb": item["maTB"],
                    "ghi_chu": item["ghiChu"],
                },
            )

        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể tạo phiếu mượn thiết bị."),
        ) from exc

    return {
        "MaYC": ma_yc,
        "MaHV": ma_hv,
        "MaNV": current_user["MaNV"],
        "MaPhong": ma_phong,
        "soThietBi": len(clean_items),
        "message": f"Đã tạo phiếu mượn {ma_yc} với {len(clean_items)} thiết bị.",
    }


@router.get("/borrow-requests/active")
def list_active_borrows(
    q: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    params: Dict[str, Any] = {}
    search_clause = ""
    if q and q.strip():
        search_clause = """
            AND (
                yc.MaYC LIKE :kw OR yc.MaPhong LIKE :kw
                OR hv.MaHV LIKE :kw OR hv.Ten LIKE :kw OR hv.MaLop LIKE :kw
                OR tb.MaTB LIKE :kw OR tb.TenTB LIKE :kw
            )
        """
        params["kw"] = f"%{q.strip()}%"

    rows = db.execute(
        text(
            f"""
            SELECT
                yc.MaYC,
                yc.MaHV,
                hv.Ten AS TenHV,
                hv.MaLop,
                hv.DonVi,
                yc.MaPhong,
                ct.MaTB,
                tb.TenTB,
                tb.MaLoai,
                l.TenLoai,
                yc.MaNV,
                nv.Ten AS TenNV,
                yc.TGMuon,
                ct.GhiChu
            FROM ChiTietYeuCau ct
            JOIN YeuCau yc ON ct.MaYC = yc.MaYC
            JOIN HocVien hv ON yc.MaHV = hv.MaHV
            JOIN ThietBi tb ON ct.MaTB = tb.MaTB
            JOIN Loai l ON tb.MaLoai = l.MaLoai
            JOIN NhanVien nv ON yc.MaNV = nv.MaNV
            WHERE ct.TrangThai = N'Đang mượn' {search_clause}
            ORDER BY yc.TGMuon DESC, yc.MaYC DESC, ct.MaTB ASC
            """
        ),
        params,
    ).fetchall()

    return [
        {
            "MaYC": r.MaYC,
            "MaHV": r.MaHV,
            "TenHV": r.TenHV,
            "MaLop": r.MaLop,
            "DonVi": r.DonVi,
            "MaPhong": r.MaPhong,
            "MaTB": r.MaTB,
            "TenTB": r.TenTB,
            "MaLoai": r.MaLoai,
            "TenLoai": r.TenLoai,
            "MaNV": r.MaNV,
            "TenNV": r.TenNV,
            "TGMuon": format_dt(r.TGMuon),
            "GhiChu": r.GhiChu or "",
        }
        for r in rows
    ]


@router.get("/borrow-requests/items")
def list_borrow_items_for_incident(
    _: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    rows = db.execute(
        text(
            """
            SELECT
                ct.MaYC,
                ct.MaTB,
                tb.TenTB,
                ct.TrangThai,
                yc.MaPhong,
                hv.Ten AS TenHV,
                yc.TGMuon
            FROM ChiTietYeuCau ct
            JOIN YeuCau yc ON ct.MaYC = yc.MaYC
            JOIN HocVien hv ON yc.MaHV = hv.MaHV
            JOIN ThietBi tb ON ct.MaTB = tb.MaTB
            ORDER BY
                CASE WHEN ct.TrangThai = N'Đang mượn' THEN 0 ELSE 1 END ASC,
                yc.TGMuon DESC,
                ct.MaYC DESC
            """
        )
    ).fetchall()

    return [
        {
            "MaYC": r.MaYC,
            "MaTB": r.MaTB,
            "TenTB": r.TenTB,
            "TrangThai": r.TrangThai,
            "MaPhong": r.MaPhong,
            "TenHV": r.TenHV,
            "TGMuon": format_dt(r.TGMuon),
        }
        for r in rows
    ]


@router.post("/borrow-requests/{maYC}/exchange")
def exchange_equipment(
    maYC: str,
    body: ExchangeEquipmentRequest,
    current_user: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    clean_yc = maYC.strip().upper()
    ma_tb_cu = body.maTB_Cu.strip().upper()
    ma_tb_moi = body.maTB_Moi.strip().upper()
    ly_do = body.lyDo.strip() or "Đổi thiết bị theo yêu cầu"
    tt_cu = body.trangThaiTB_Cu.strip()

    if not ma_tb_cu or not ma_tb_moi:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng chọn thiết bị cũ và thiết bị mới thay thế.",
        )

    if ma_tb_cu == ma_tb_moi:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Thiết bị mới phải khác thiết bị cũ.",
        )

    if tt_cu not in _ALLOWED_EXCHANGE_OLD_STATUS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Trạng thái cập nhật cho thiết bị cũ không hợp lệ.",
        )

    dup_in_req = db.execute(
        text("SELECT 1 FROM ChiTietYeuCau WHERE MaYC = :ma_yc AND MaTB = :ma_tb"),
        {"ma_yc": clean_yc, "ma_tb": ma_tb_moi},
    ).fetchone()
    if dup_in_req:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Thiết bị {ma_tb_moi} đã từng nằm trong phiếu {clean_yc}, vui lòng chọn thiết bị khác.",
        )

    try:
        ma_doi = generate_next_code(db, "DoiThietBi", "MaDoi", "DOI")
        ma_sc = generate_next_code(db, "SuCo", "MaSC", "SC") if tt_cu == "Hỏng" else None

        db.execute(
            text(
                """
                EXEC sp_DoiThietBi
                    @MaDoi = :ma_doi,
                    @MaYC = :ma_yc,
                    @MaTB_Cu = :ma_tb_cu,
                    @MaTB_Moi = :ma_tb_moi,
                    @MaNV = :ma_nv,
                    @LyDo = :ly_do,
                    @TrangThaiTB_Cu = :tt_cu,
                    @MaSC_TuDong = :ma_sc
                """
            ),
            {
                "ma_doi": ma_doi,
                "ma_yc": clean_yc,
                "ma_tb_cu": ma_tb_cu,
                "ma_tb_moi": ma_tb_moi,
                "ma_nv": current_user["MaNV"],
                "ly_do": ly_do,
                "tt_cu": tt_cu,
                "ma_sc": ma_sc,
            },
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể đổi thiết bị."),
        ) from exc

    return {
        "MaDoi": ma_doi,
        "MaYC": clean_yc,
        "MaTB_Cu": ma_tb_cu,
        "MaTB_Moi": ma_tb_moi,
        "MaSC": ma_sc,
        "message": f"Đã đổi {ma_tb_cu} sang {ma_tb_moi} ({ma_doi}) thành công.",
    }


@router.post("/borrow-requests/{maYC}/return")
def return_equipment(
    maYC: str,
    body: ReturnEquipmentRequest,
    current_user: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    clean_yc = maYC.strip().upper()
    ma_tb = body.maTB.strip().upper()
    ghi_chu = (body.ghiChu or "").strip() or None

    if not ma_tb:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng cung cấp mã thiết bị cần trả.",
        )

    try:
        db.execute(
            text(
                """
                EXEC sp_TraThietBi
                    @MaYC = :ma_yc,
                    @MaTB = :ma_tb,
                    @MaNV_NhanTra = :ma_nv,
                    @GhiChu = :ghi_chu
                """
            ),
            {
                "ma_yc": clean_yc,
                "ma_tb": ma_tb,
                "ma_nv": current_user["MaNV"],
                "ghi_chu": ghi_chu,
            },
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=extract_sql_error(exc, "Không thể nhận trả thiết bị."),
        ) from exc

    return {
        "MaYC": clean_yc,
        "MaTB": ma_tb,
        "MaNV_NhanTra": current_user["MaNV"],
        "message": f"Đã nhận trả thiết bị {ma_tb} (Phiếu {clean_yc}).",
    }


@router.get("/history/exchange-return")
def list_exchange_return_history(
    trangThai: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_staff),
    db: Session = Depends(get_db),
):
    conditions = ["ct.TrangThai <> N'Đang mượn'"]
    params: Dict[str, Any] = {}

    if trangThai and trangThai.upper() != "ALL":
        conditions.append("ct.TrangThai = :trang_thai")
        params["trang_thai"] = trangThai.strip()

    if q and q.strip():
        conditions.append(
            """
            (
                yc.MaYC LIKE :kw OR yc.MaPhong LIKE :kw
                OR hv.MaHV LIKE :kw OR hv.Ten LIKE :kw OR hv.MaLop LIKE :kw
                OR ct.MaTB LIKE :kw OR tb.TenTB LIKE :kw
            )
            """
        )
        params["kw"] = f"%{q.strip()}%"

    where_sql = " AND ".join(conditions)
    rows = db.execute(
        text(
            f"""
            SELECT
                yc.MaYC,
                yc.MaPhong,
                hv.MaHV,
                hv.Ten AS TenHV,
                hv.MaLop,
                ct.MaTB,
                tb.TenTB,
                yc.TGMuon,
                ct.TGTra,
                yc.MaNV AS MaNV_Phat,
                nvPhat.Ten AS TenNV_Phat,
                ct.MaNV_NhanTra,
                nvNhan.Ten AS TenNV_NhanTra,
                ct.TrangThai,
                ct.GhiChu
            FROM ChiTietYeuCau ct
            JOIN YeuCau yc ON ct.MaYC = yc.MaYC
            JOIN HocVien hv ON yc.MaHV = hv.MaHV
            JOIN ThietBi tb ON ct.MaTB = tb.MaTB
            JOIN NhanVien nvPhat ON yc.MaNV = nvPhat.MaNV
            LEFT JOIN NhanVien nvNhan ON ct.MaNV_NhanTra = nvNhan.MaNV
            WHERE {where_sql}
            ORDER BY ISNULL(ct.TGTra, yc.TGMuon) DESC, yc.MaYC DESC
            """
        ),
        params,
    ).fetchall()

    return [
        {
            "MaYC": r.MaYC,
            "MaPhong": r.MaPhong,
            "MaHV": r.MaHV,
            "TenHV": r.TenHV,
            "MaLop": r.MaLop,
            "MaTB": r.MaTB,
            "TenTB": r.TenTB,
            "TGMuon": format_dt(r.TGMuon),
            "TGTra": format_dt(r.TGTra),
            "MaNV_Phat": r.MaNV_Phat,
            "TenNV_Phat": r.TenNV_Phat,
            "MaNV_NhanTra": r.MaNV_NhanTra,
            "TenNV_NhanTra": r.TenNV_NhanTra,
            "TrangThai": r.TrangThai,
            "GhiChu": r.GhiChu or "",
        }
        for r in rows
    ]

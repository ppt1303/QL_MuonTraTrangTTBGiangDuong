from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from core.deps import require_admin
from core.security import hash_password
from core.utils import extract_sql_error
from db.database import get_db
from models.accounts import CreateAccountRequest, ResetPasswordRequest, UpdateRoleRequest

router = APIRouter(prefix="/api/admin/accounts", tags=["Admin - Accounts"])


def _ensure_exists(db: Session, ma_nv: str) -> str:
    clean_ma = ma_nv.strip().upper()
    if not db.execute(text("SELECT 1 FROM NguoiDung WHERE MaNV = :ma_nv"), {"ma_nv": clean_ma}).fetchone():
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Không tìm thấy tài khoản {clean_ma}.")
    return clean_ma


@router.get("")
def list_accounts(_: dict = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.execute(
        text(
            "SELECT nd.MaNV, nv.Ten, nv.ChucVu, nv.SDT, nd.LaAdmin "
            "FROM NguoiDung nd JOIN NhanVien nv ON nd.MaNV = nv.MaNV ORDER BY nd.MaNV ASC"
        )
    ).fetchall()
    return [{**r._mapping, "SDT": r.SDT or "", "LaAdmin": bool(r.LaAdmin)} for r in rows]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_account(body: CreateAccountRequest, _: dict = Depends(require_admin), db: Session = Depends(get_db)):
    ma_nv = body.maNV.strip().upper()
    ten = body.ten.strip()
    chuc_vu = body.chucVu.strip()
    sdt = (body.sdt or "").strip() or None
    mat_khau = body.matKhau.strip()

    if not ma_nv or not ten or not chuc_vu or not mat_khau:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vui lòng nhập đầy đủ Mã NV, Họ tên, Chức vụ và Mật khẩu.")
    if db.execute(text("SELECT 1 FROM NguoiDung WHERE MaNV = :ma_nv"), {"ma_nv": ma_nv}).fetchone():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Tài khoản {ma_nv} đã tồn tại.")

    try:
        db.execute(
            text("EXEC sp_TaoTaiKhoanNhanVien @MaNV=:ma_nv, @Ten=:ten, @ChucVu=:chuc_vu, @SDT=:sdt, @MatKhau=:mat_khau, @LaAdmin=:la_admin"),
            {
                "ma_nv": ma_nv,
                "ten": ten,
                "chuc_vu": chuc_vu,
                "sdt": sdt,
                "mat_khau": hash_password(mat_khau),
                "la_admin": int(body.laAdmin),
            },
        )
        db.commit()
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, extract_sql_error(exc, "Không thể tạo tài khoản nhân viên.")) from exc

    return {"MaNV": ma_nv, "Ten": ten, "ChucVu": chuc_vu, "SDT": sdt or "", "LaAdmin": bool(body.laAdmin)}


@router.patch("/{maNV}/role")
def update_account_role(maNV: str, body: UpdateRoleRequest, current_user: dict = Depends(require_admin), db: Session = Depends(get_db)):
    clean_ma = maNV.strip().upper()
    if clean_ma == current_user["MaNV"].upper() and not body.laAdmin:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Không thể tự hạ quyền quản trị của tài khoản đang đăng nhập.")
    _ensure_exists(db, clean_ma)
    db.execute(text("UPDATE NguoiDung SET LaAdmin = :la_admin WHERE MaNV = :ma_nv"), {"la_admin": int(body.laAdmin), "ma_nv": clean_ma})
    db.commit()
    return {"MaNV": clean_ma, "LaAdmin": bool(body.laAdmin)}


@router.patch("/{maNV}/reset-password")
def reset_account_password(maNV: str, body: ResetPasswordRequest = ResetPasswordRequest(), _: dict = Depends(require_admin), db: Session = Depends(get_db)):
    clean_ma = _ensure_exists(db, maNV)
    new_pwd = (body.matKhauMoi or "").strip() or "123456"
    db.execute(text("UPDATE NguoiDung SET MatKhau = :mat_khau WHERE MaNV = :ma_nv"), {"mat_khau": hash_password(new_pwd), "ma_nv": clean_ma})
    db.commit()
    return {"message": f"Đã đặt lại mật khẩu cho tài khoản {clean_ma}."}


@router.delete("/{maNV}")
def delete_account(maNV: str, current_user: dict = Depends(require_admin), db: Session = Depends(get_db)):
    clean_ma = maNV.strip().upper()
    if clean_ma == current_user["MaNV"].upper():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Không thể xóa tài khoản đang đăng nhập.")
    _ensure_exists(db, clean_ma)
    db.execute(text("DELETE FROM NguoiDung WHERE MaNV = :ma_nv"), {"ma_nv": clean_ma})
    db.commit()
    return {"message": f"Đã xóa tài khoản đăng nhập {clean_ma}."}

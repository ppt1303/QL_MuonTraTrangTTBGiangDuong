from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import text
from sqlalchemy.orm import Session

from core.security import decode_access_token
from db.database import get_db

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> dict:
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Chưa đăng nhập hoặc thiếu mã xác thực.")

    token = credentials.credentials
    try:
        payload = decode_access_token(token)
    except ValueError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc)) from exc

    ma_nv = payload.get("sub")
    if not ma_nv:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Thông tin phiên đăng nhập không hợp lệ.")

    row = db.execute(
        text(
            "SELECT nv.MaNV, nv.Ten, nv.ChucVu, nv.SDT, nd.LaAdmin "
            "FROM NguoiDung nd JOIN NhanVien nv ON nd.MaNV = nv.MaNV "
            "WHERE nd.MaNV = :ma_nv"
        ),
        {"ma_nv": ma_nv},
    ).fetchone()
    if not row:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Tài khoản không tồn tại hoặc đã bị thu hồi.")

    return {**row._mapping, "LaAdmin": bool(row.LaAdmin), "token": token}


def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    if not current_user.get("LaAdmin"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chỉ quản trị viên mới có quyền truy cập chức năng này.")
    return current_user


def require_staff(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user.get("LaAdmin"):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Chức năng này dành cho nhân viên trực giảng đường.")
    return current_user

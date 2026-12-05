from typing import Any, Dict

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
) -> Dict[str, Any]:
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Chưa đăng nhập hoặc thiếu mã xác thực.",
        )

    token = credentials.credentials
    try:
        payload = decode_access_token(token)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        ) from exc

    ma_nv = payload.get("sub")
    if not ma_nv:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Thông tin phiên đăng nhập không hợp lệ.",
        )

    row = db.execute(
        text(
            """
            SELECT nv.MaNV, nv.Ten, nv.ChucVu, nv.SDT, nd.LaAdmin
            FROM NguoiDung nd
            JOIN NhanVien nv ON nd.MaNV = nv.MaNV
            WHERE nd.MaNV = :ma_nv
            """
        ),
        {"ma_nv": ma_nv},
    ).fetchone()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tài khoản không tồn tại hoặc đã bị thu hồi.",
        )

    return {
        "MaNV": row.MaNV,
        "Ten": row.Ten,
        "ChucVu": row.ChucVu,
        "SDT": row.SDT,
        "LaAdmin": bool(row.LaAdmin),
        "token": token,
    }


def require_admin(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if not current_user.get("LaAdmin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ quản trị viên mới có quyền truy cập chức năng này.",
        )
    return current_user


def require_staff(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if current_user.get("LaAdmin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chức năng này dành cho nhân viên trực giảng đường.",
        )
    return current_user

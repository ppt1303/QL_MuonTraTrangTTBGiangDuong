from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from core.deps import get_current_user
from core.security import (
    create_access_token,
    hash_password,
    is_password_hashed,
    revoke_token,
    verify_password,
)
from db.database import get_db
from models.auth import LoginRequest, LoginResponse, UserProfile

router = APIRouter(prefix="/api/auth", tags=["Auth"])


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    ma_nv = body.maNV.strip().upper()
    mat_khau = body.matKhau

    if not ma_nv or not mat_khau:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Vui lòng nhập đầy đủ mã nhân viên và mật khẩu.",
        )

    cred_row = db.execute(
        text("SELECT MaNV, MatKhau FROM NguoiDung WHERE MaNV = :ma_nv"),
        {"ma_nv": ma_nv},
    ).fetchone()

    if not cred_row or not verify_password(mat_khau, cred_row.MatKhau):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Mã nhân viên hoặc mật khẩu không chính xác.",
        )

    stored_pwd = cred_row.MatKhau
    profile = db.execute(
        text("EXEC sp_DangNhap @MaNV = :ma_nv, @MatKhau = :mat_khau"),
        {"ma_nv": cred_row.MaNV, "mat_khau": stored_pwd},
    ).fetchone()

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Không tìm thấy hồ sơ nhân viên tương ứng.",
        )

    if not is_password_hashed(stored_pwd):
        db.execute(
            text("UPDATE NguoiDung SET MatKhau = :new_hash WHERE MaNV = :ma_nv"),
            {"new_hash": hash_password(mat_khau), "ma_nv": cred_row.MaNV},
        )
        db.commit()

    access_token = create_access_token(
        {"sub": profile.MaNV, "la_admin": bool(profile.LaAdmin)}
    )

    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        MaNV=profile.MaNV,
        Ten=profile.Ten,
        ChucVu=profile.ChucVu,
        SDT=profile.SDT,
        LaAdmin=bool(profile.LaAdmin),
    )


@router.post("/logout")
def logout(current_user: Dict[str, Any] = Depends(get_current_user)):
    revoke_token(current_user.get("token", ""))
    return {"message": "Đã đăng xuất thành công."}


@router.get("/me", response_model=UserProfile)
def get_me(current_user: Dict[str, Any] = Depends(get_current_user)):
    return UserProfile(
        MaNV=current_user["MaNV"],
        Ten=current_user["Ten"],
        ChucVu=current_user["ChucVu"],
        SDT=current_user.get("SDT"),
        LaAdmin=bool(current_user["LaAdmin"]),
    )

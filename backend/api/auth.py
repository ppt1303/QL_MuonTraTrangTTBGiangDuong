from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import text
from sqlalchemy.orm import Session

from core.deps import get_current_user
from core.security import create_access_token, hash_password, is_password_hashed, revoke_token, verify_password
from db.database import get_db
from models.auth import LoginRequest, LoginResponse, UserProfile

router = APIRouter(prefix="/api/auth", tags=["Auth"])


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, db: Session = Depends(get_db)):
    ma_nv = body.maNV.strip()
    if not ma_nv or not body.matKhau:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Vui lòng nhập đầy đủ mã nhân viên và mật khẩu.")

    cred = db.execute(
        text("SELECT MaNV, MatKhau FROM NguoiDung WHERE MaNV = :ma_nv"),
        {"ma_nv": ma_nv},
    ).fetchone()
    if not cred or not verify_password(body.matKhau, cred.MatKhau):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Mã nhân viên hoặc mật khẩu không chính xác.")

    profile = db.execute(
        text("EXEC sp_DangNhap @MaNV = :ma_nv, @MatKhau = :mat_khau"),
        {"ma_nv": cred.MaNV, "mat_khau": cred.MatKhau},
    ).fetchone()
    if not profile:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Không tìm thấy hồ sơ nhân viên tương ứng.")

    if not is_password_hashed(cred.MatKhau):
        db.execute(
            text("UPDATE NguoiDung SET MatKhau = :new_hash WHERE MaNV = :ma_nv"),
            {"new_hash": hash_password(body.matKhau), "ma_nv": cred.MaNV},
        )
        db.commit()

    token = create_access_token({"sub": profile.MaNV, "la_admin": bool(profile.LaAdmin)})
    return LoginResponse(
        access_token=token,
        MaNV=profile.MaNV,
        Ten=profile.Ten,
        ChucVu=profile.ChucVu,
        SDT=profile.SDT,
        LaAdmin=bool(profile.LaAdmin),
    )


@router.post("/logout")
def logout(current_user: dict = Depends(get_current_user)):
    revoke_token(current_user.get("token", ""))
    return {"message": "Đã đăng xuất thành công."}


@router.get("/me", response_model=UserProfile)
def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

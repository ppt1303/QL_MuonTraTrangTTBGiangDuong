from pydantic import BaseModel


class LoginRequest(BaseModel):
    maNV: str
    matKhau: str


class UserProfile(BaseModel):
    MaNV: str
    Ten: str
    ChucVu: str
    SDT: str | None = None
    LaAdmin: bool


class LoginResponse(UserProfile):
    access_token: str
    token_type: str = "bearer"

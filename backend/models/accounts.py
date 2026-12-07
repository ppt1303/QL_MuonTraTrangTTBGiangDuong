from pydantic import BaseModel


class CreateAccountRequest(BaseModel):
    maNV: str
    ten: str
    chucVu: str
    sdt: str | None = ""
    matKhau: str
    laAdmin: bool = False


class UpdateRoleRequest(BaseModel):
    laAdmin: bool


class ResetPasswordRequest(BaseModel):
    matKhauMoi: str = "123456"

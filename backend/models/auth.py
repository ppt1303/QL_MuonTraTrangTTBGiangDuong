from typing import Optional
from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class LoginRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maNV: str = Field(validation_alias=AliasChoices("maNV", "MaNV", "username"))
    matKhau: str = Field(validation_alias=AliasChoices("matKhau", "MatKhau", "password"))


class UserProfile(BaseModel):
    MaNV: str
    Ten: str
    ChucVu: str
    SDT: Optional[str] = None
    LaAdmin: bool


class LoginResponse(UserProfile):
    access_token: str
    token_type: str = "bearer"

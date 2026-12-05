from typing import Optional
from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class CreateAccountRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maNV: str = Field(validation_alias=AliasChoices("maNV", "MaNV"))
    ten: str = Field(validation_alias=AliasChoices("ten", "Ten"))
    chucVu: str = Field(validation_alias=AliasChoices("chucVu", "ChucVu"))
    sdt: Optional[str] = Field(default="", validation_alias=AliasChoices("sdt", "SDT"))
    matKhau: str = Field(validation_alias=AliasChoices("matKhau", "MatKhau"))
    laAdmin: bool = Field(default=False, validation_alias=AliasChoices("laAdmin", "LaAdmin"))


class UpdateRoleRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    laAdmin: bool = Field(validation_alias=AliasChoices("laAdmin", "LaAdmin"))


class ResetPasswordRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    matKhauMoi: str = Field(
        default="123456",
        validation_alias=AliasChoices("matKhauMoi", "MatKhauMoi", "matKhau", "MatKhau"),
    )

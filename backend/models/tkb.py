from typing import Optional
from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class TKBCreateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maLop: str = Field(validation_alias=AliasChoices("maLop", "MaLop"))
    maPhong: str = Field(validation_alias=AliasChoices("maPhong", "MaPhong"))
    ngay: str = Field(validation_alias=AliasChoices("ngay", "Ngay"))
    buoi: str = Field(validation_alias=AliasChoices("buoi", "Buoi"))
    gioHoc: str = Field(validation_alias=AliasChoices("gioHoc", "GioHoc"))
    tenMon: str = Field(validation_alias=AliasChoices("tenMon", "TenMon"))
    tenLop: Optional[str] = Field(default=None, validation_alias=AliasChoices("tenLop", "TenLop"))


class TKBUpdateRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maLop: str = Field(validation_alias=AliasChoices("maLop", "MaLop"))
    maPhong: str = Field(validation_alias=AliasChoices("maPhong", "MaPhong"))
    ngay: str = Field(validation_alias=AliasChoices("ngay", "Ngay"))
    buoi: str = Field(validation_alias=AliasChoices("buoi", "Buoi"))
    gioHoc: str = Field(validation_alias=AliasChoices("gioHoc", "GioHoc"))
    tenMon: str = Field(validation_alias=AliasChoices("tenMon", "TenMon"))

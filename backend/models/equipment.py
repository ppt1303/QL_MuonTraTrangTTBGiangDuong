from typing import Optional
from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class CreateCategoryRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maLoai: str = Field(validation_alias=AliasChoices("maLoai", "MaLoai"))
    tenLoai: str = Field(validation_alias=AliasChoices("tenLoai", "TenLoai"))


class CreateEquipmentRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maTB: str = Field(validation_alias=AliasChoices("maTB", "MaTB"))
    tenTB: str = Field(validation_alias=AliasChoices("tenTB", "TenTB"))
    maLoai: str = Field(validation_alias=AliasChoices("maLoai", "MaLoai"))
    trangThai: str = Field(
        default="Sẵn sàng",
        validation_alias=AliasChoices("trangThai", "TrangThai"),
    )
    tinhTrang: Optional[str] = Field(
        default="Bình thường",
        validation_alias=AliasChoices("tinhTrang", "TinhTrang"),
    )

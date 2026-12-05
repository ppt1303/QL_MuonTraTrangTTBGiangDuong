from typing import List, Optional
from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class BorrowEquipmentItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maTB: str = Field(validation_alias=AliasChoices("maTB", "MaTB"))
    ghiChu: Optional[str] = Field(default="", validation_alias=AliasChoices("ghiChu", "GhiChu"))


class CreateBorrowRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maHV: str = Field(validation_alias=AliasChoices("maHV", "MaHV"))
    ten: Optional[str] = Field(default=None, validation_alias=AliasChoices("ten", "Ten", "tenHV", "TenHV"))
    maLop: Optional[str] = Field(default=None, validation_alias=AliasChoices("maLop", "MaLop"))
    donVi: Optional[str] = Field(default=None, validation_alias=AliasChoices("donVi", "DonVi"))
    sdt: Optional[str] = Field(default=None, validation_alias=AliasChoices("sdt", "SDT"))
    maPhong: str = Field(validation_alias=AliasChoices("maPhong", "MaPhong"))
    ghiChu: Optional[str] = Field(default="", validation_alias=AliasChoices("ghiChu", "GhiChu"))
    thietBi: List[BorrowEquipmentItem] = Field(validation_alias=AliasChoices("thietBi", "ThietBi"))


class ExchangeEquipmentRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maTB_Cu: str = Field(validation_alias=AliasChoices("maTB_Cu", "MaTB_Cu"))
    maTB_Moi: str = Field(validation_alias=AliasChoices("maTB_Moi", "MaTB_Moi"))
    lyDo: str = Field(validation_alias=AliasChoices("lyDo", "LyDo"))
    trangThaiTB_Cu: str = Field(
        default="Hỏng",
        validation_alias=AliasChoices("trangThaiTB_Cu", "TrangThaiTB_Cu"),
    )


class ReturnEquipmentRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maTB: str = Field(validation_alias=AliasChoices("maTB", "MaTB"))
    ghiChu: Optional[str] = Field(default=None, validation_alias=AliasChoices("ghiChu", "GhiChu"))

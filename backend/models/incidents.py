from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class CreateIncidentRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    maYC: str = Field(validation_alias=AliasChoices("maYC", "MaYC"))
    maTB: str = Field(validation_alias=AliasChoices("maTB", "MaTB"))
    ndSuCo: str = Field(validation_alias=AliasChoices("ndSuCo", "NDSuCo", "noiDung", "NoiDung"))
    trangThaiTB: str = Field(
        default="Hỏng",
        validation_alias=AliasChoices("trangThaiTB", "TrangThaiTB"),
    )


class ResolveIncidentRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    xuLy: str = Field(validation_alias=AliasChoices("xuLy", "XuLy"))
    trangThaiSauXuLy: str = Field(
        default="Sẵn sàng",
        validation_alias=AliasChoices("trangThaiSauXuLy", "TrangThaiSauXuLy"),
    )

from pydantic import AliasChoices, BaseModel, ConfigDict, Field


class CreateLogRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    noiDung: str = Field(validation_alias=AliasChoices("noiDung", "NoiDung"))

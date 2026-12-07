from pydantic import BaseModel


class CreateLogRequest(BaseModel):
    noiDung: str

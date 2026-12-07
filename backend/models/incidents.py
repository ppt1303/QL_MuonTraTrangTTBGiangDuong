from pydantic import BaseModel


class CreateIncidentRequest(BaseModel):
    maYC: str
    maTB: str
    ndSuCo: str
    trangThaiTB: str = "Hỏng"


class ResolveIncidentRequest(BaseModel):
    xuLy: str
    trangThaiSauXuLy: str = "Sẵn sàng"

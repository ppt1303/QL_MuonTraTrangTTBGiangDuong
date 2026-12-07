from pydantic import BaseModel


class CreateCategoryRequest(BaseModel):
    maLoai: str
    tenLoai: str


class CreateEquipmentRequest(BaseModel):
    maTB: str
    tenTB: str
    maLoai: str
    trangThai: str = "Sẵn sàng"
    tinhTrang: str | None = "Bình thường"

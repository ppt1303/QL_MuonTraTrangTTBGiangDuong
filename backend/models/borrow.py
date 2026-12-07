from pydantic import BaseModel


class BorrowEquipmentItem(BaseModel):
    maTB: str
    ghiChu: str | None = ""


class CreateBorrowRequest(BaseModel):
    maHV: str
    ten: str | None = None
    maLop: str | None = None
    donVi: str | None = None
    sdt: str | None = None
    maPhong: str
    ghiChu: str | None = ""
    thietBi: list[BorrowEquipmentItem]


class ExchangeEquipmentRequest(BaseModel):
    maTB_Cu: str
    maTB_Moi: str
    lyDo: str
    trangThaiTB_Cu: str = "Hỏng"


class ReturnEquipmentRequest(BaseModel):
    maTB: str
    ghiChu: str | None = None

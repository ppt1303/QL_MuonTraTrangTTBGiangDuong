from pydantic import BaseModel


class TKBUpdateRequest(BaseModel):
    maLop: str
    maPhong: str
    ngay: str
    buoi: str
    gioHoc: str
    tenMon: str


class TKBCreateRequest(TKBUpdateRequest):
    tenLop: str | None = None

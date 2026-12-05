from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from api.accounts import router as accounts_router
from api.auth import router as auth_router
from api.borrow import router as borrow_router
from api.dashboard import router as dashboard_router
from api.equipment import router as equipment_router
from api.incidents import router as incidents_router
from api.logs import router as logs_router
from api.tkb import router as tkb_router

app = FastAPI(
    title="Hệ Thống Quản Lý Mượn - Đổi - Trả Trang Thiết Bị Giảng Đường H3",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(equipment_router)
app.include_router(borrow_router)
app.include_router(tkb_router)
app.include_router(incidents_router)
app.include_router(logs_router)
app.include_router(accounts_router)


if __name__ == "__main__":
    uvicorn.run(app, host="localhost", port=8000)

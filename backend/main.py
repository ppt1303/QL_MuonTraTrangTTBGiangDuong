from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from api import accounts, auth, borrow, dashboard, equipment, incidents, logs, tkb

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for module in (auth, dashboard, equipment, borrow, tkb, incidents, logs, accounts):
    app.include_router(module.router)

if __name__ == "__main__":
    uvicorn.run(app, host="localhost", port=8000)

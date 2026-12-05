from typing import Any, Dict

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from core.deps import get_current_user
from db.database import get_db
from models.dashboard import DashboardSummaryResponse

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    _: Dict[str, Any] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.execute(
        text(
            """
            SELECT
                (SELECT COUNT(*) FROM ThietBi WHERE TrangThai = N'Sẵn sàng') AS readyCount,
                (SELECT COUNT(*) FROM ThietBi WHERE TrangThai = N'Đang mượn') AS borrowedCount,
                (SELECT COUNT(*) FROM YeuCau WHERE CAST(TGMuon AS DATE) = CAST(GETDATE() AS DATE)) AS todayBorrowRequestsCount,
                (SELECT COUNT(*) FROM ThietBi WHERE TrangThai IN (N'Hỏng', N'Đang bảo trì', N'Mất')) AS brokenOrMaintenanceCount,
                (SELECT COUNT(*) FROM ChiTietYeuCau WHERE TrangThai = N'Đang mượn') AS activeLoansCount,
                (SELECT COUNT(*) FROM SuCo WHERE TrangThaiXuLy <> N'Đã giải quyết') AS openIncidentsCount
            """
        )
    ).fetchone()

    return DashboardSummaryResponse(
        readyCount=int(row.readyCount or 0),
        borrowedCount=int(row.borrowedCount or 0),
        todayBorrowRequestsCount=int(row.todayBorrowRequestsCount or 0),
        brokenOrMaintenanceCount=int(row.brokenOrMaintenanceCount or 0),
        activeLoansCount=int(row.activeLoansCount or 0),
        openIncidentsCount=int(row.openIncidentsCount or 0),
    )

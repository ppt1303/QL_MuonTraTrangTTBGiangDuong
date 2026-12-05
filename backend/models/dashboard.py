from pydantic import BaseModel


class DashboardSummaryResponse(BaseModel):
    readyCount: int
    borrowedCount: int
    todayBorrowRequestsCount: int
    brokenOrMaintenanceCount: int
    activeLoansCount: int
    openIncidentsCount: int


from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, scoped_session
from sqlalchemy.engine import URL

# Cau hinh ket noi SQL Server bang Windows Authentication
connection_url = URL.create(
    "mssql+pyodbc",
    host="PHAMPUTINL",
    database="QL_MuonTraTrangThietBiGiangDuong",
    query={
        "driver": "ODBC Driver 18 for SQL Server",
        "Trusted_Connection": "yes",
        "TrustServerCertificate": "yes"
    }
)

# Khoi tao ket noi
engine = create_engine(
    connection_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    pool_size=20
)

# Quan ly session
SessionLocal = scoped_session(
    sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=engine
    )
)

# Khai bao Base
Base = declarative_base()


# Tao session cho moi request
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

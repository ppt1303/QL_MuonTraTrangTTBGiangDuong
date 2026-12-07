from datetime import date, datetime
import re

from sqlalchemy import text
from sqlalchemy.orm import Session

_ALLOWED_CODE_TARGETS = {
    ("YeuCau", "MaYC"),
    ("DoiThietBi", "MaDoi"),
    ("SuCo", "MaSC"),
    ("NhatKy", "MaNK"),
    ("TKB", "MaTKB"),
}


def generate_next_code(db: Session, table_name: str, pk_column: str, prefix: str, pad: int = 3) -> str:
    if (table_name, pk_column) not in _ALLOWED_CODE_TARGETS:
        raise ValueError(f"Unsupported code target: {table_name}.{pk_column}")

    row = db.execute(
        text(
            f"SELECT ISNULL(MAX(TRY_CAST(SUBSTRING({pk_column}, :start_pos, 20) AS INT)), 0) AS max_num "
            f"FROM {table_name} WITH (UPDLOCK, HOLDLOCK) WHERE {pk_column} LIKE :like_pattern"
        ),
        {"start_pos": len(prefix) + 1, "like_pattern": f"{prefix}%"},
    ).fetchone()
    return f"{prefix}{int(row.max_num or 0) + 1:0{pad}d}"


def format_dt(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.strftime("%d/%m/%Y %H:%M") if isinstance(value, datetime) else str(value)


def format_date_iso(value: date | None) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date().isoformat()
    return value.isoformat() if isinstance(value, date) else str(value)


def extract_sql_error(exc: Exception, fallback: str = "Thao tác dữ liệu không hợp lệ.") -> str:
    match = re.search(r"\[SQL Server\](.+?)(?:\(\d+\)|$)", str(getattr(exc, "orig", exc)))
    return match.group(1).strip() if match and match.group(1).strip() else fallback

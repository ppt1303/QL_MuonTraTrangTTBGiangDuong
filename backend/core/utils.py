import re
from datetime import date, datetime
from typing import Optional

from sqlalchemy import text
from sqlalchemy.orm import Session

_ALLOWED_CODE_TARGETS = {
    ("YeuCau", "MaYC"),
    ("DoiThietBi", "MaDoi"),
    ("SuCo", "MaSC"),
    ("NhatKy", "MaNK"),
    ("TKB", "MaTKB"),
}


def generate_next_code(
    db: Session,
    table_name: str,
    pk_column: str,
    prefix: str,
    pad: int = 3,
) -> str:
    if (table_name, pk_column) not in _ALLOWED_CODE_TARGETS:
        raise ValueError(f"Unsupported code target: {table_name}.{pk_column}")

    prefix_len = len(prefix)
    row = db.execute(
        text(
            f"""
            SELECT ISNULL(
                MAX(TRY_CAST(SUBSTRING({pk_column}, :start_pos, 20) AS INT)),
                0
            ) AS max_num
            FROM {table_name} WITH (UPDLOCK, HOLDLOCK)
            WHERE {pk_column} LIKE :like_pattern
            """
        ),
        {"start_pos": prefix_len + 1, "like_pattern": f"{prefix}%"},
    ).fetchone()

    next_num = int(row.max_num or 0) + 1
    return f"{prefix}{next_num:0{pad}d}"


def format_dt(value: Optional[datetime]) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.strftime("%d/%m/%Y %H:%M")
    return str(value)


def format_date_iso(value: Optional[date]) -> Optional[str]:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    return str(value)


def extract_sql_error(exc: Exception, fallback: str = "Thao tác dữ liệu không hợp lệ.") -> str:
    raw = str(getattr(exc, "orig", exc))
    match = re.search(r"\[SQL Server\](.+?)(?:\(\d+\)|$)", raw)
    if match:
        cleaned = match.group(1).strip()
        if cleaned:
            return cleaned
    return fallback

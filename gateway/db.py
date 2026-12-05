"""Gateway DB access: connects as gateway_user, which can only use the vault schema."""
from __future__ import annotations

import os

from sqlalchemy import Engine, create_engine

_engine: Engine | None = None


def vault() -> str:
    return f"`{os.environ.get('VAULT_DB', 'vault')}`"


def engine() -> Engine:
    global _engine
    if _engine is None:
        url = (f"mysql+pymysql://gateway_user:{os.environ.get('MYSQL_GATEWAY_PASSWORD', '')}@"
               f"{os.environ.get('MYSQL_HOST', 'mysql')}:{os.environ.get('MYSQL_PORT', '3306')}/"
               f"{os.environ.get('VAULT_DB', 'vault')}?charset=utf8mb4")
        _engine = create_engine(url, pool_pre_ping=True, pool_recycle=1800)
    return _engine

"""Audit package: `from app import audit; audit.write(...)`."""
from app.audit.log import write  # noqa: F401
from app.audit.verify import verify  # noqa: F401

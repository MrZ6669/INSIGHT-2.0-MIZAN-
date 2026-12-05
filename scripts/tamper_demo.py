"""Tamper demo: the database refuses to edit an audit row (app account, no root); the chain still verifies."""
import subprocess
import sys

CODE = """
from sqlalchemy import text
from app import audit, db
from app.audit.log import table
try:
    with db.engine().begin() as c:
        c.execute(text(f"UPDATE {table()} SET result='ok' WHERE seq = 1"))
    print("UPDATE accepted: PROBLEM")
except Exception as e:
    print("UPDATE refused by the database:", str(getattr(e, 'orig', e))[:120])
print("verify:", audit.verify()["message"])
"""
sys.exit(subprocess.call(["docker", "compose", "exec", "-T", "app", "python", "-c", CODE]))

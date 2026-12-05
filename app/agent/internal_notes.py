"""Internal notes (pain point 3): the suspicion firewall's internal side.

When the alerts on a file meet the trigger (section 9.3), the agent writes an accountant-only note
with the LOCAL model (template fallback). Notes live in their own table, are never given to the drafting
prompt and never appear in an outbox payload.
"""
from __future__ import annotations

import json
import uuid
from datetime import UTC, datetime
from sqlalchemy import text

from app import audit, db
from app.llm import router

TRIGGER_CODES = {"BANK_DETAILS_CHANGED", "AMOUNT_OUTLIER"}



def should_trigger(alerts: list[dict]) -> bool:
    """>= 2 warning/critical alerts on one file, including a changed IBAN or an outlier amount."""
    serious = [a for a in alerts if a["severity"] in ("warning", "critical")]
    return len(serious) >= 2 and any(a["code"] in TRIGGER_CODES for a in serious)


def template(alerts: list[dict]) -> str:
    codes = ", ".join(sorted({a["code"] for a in alerts}))
    return (f"Signaux de contrôle interne sur ce dossier : {codes}. "
            "Avant tout paiement, vérifier les coordonnées bancaires auprès du fournisseur par un canal connu "
            "et rapprocher le montant de l'historique. Revue interne recommandée.")


def create_if_needed(file_id: str, alerts: list[dict]) -> str | None:
    """Write the note when the trigger is met. Returns the note id, or None."""
    if not should_trigger(alerts):
        return None
    facts = "\n".join(f"- {a['code']} ({a['severity']}) : " + ", ".join(
        f"{e['field']}={e['value_ref']}" for e in a["evidence"]) for a in alerts)
    try:
        note = router.run("write_internal_note", f"<alerts>\n{facts}\n</alerts>", file_id=file_id)
        summary, source = note.summary, "model"
    except (router.InvalidOutput, router.LocalModelUnavailable):
        summary, source = template(alerts), "template"
    note_id = str(uuid.uuid4())
    with db.engine().begin() as conn:
        conn.execute(text("INSERT INTO internal_notes (id, file_id, signals, summary, created_at)"
                          " VALUES (:id, :f, :s, :sum, :t)"),
                     {"id": note_id, "f": file_id, "s": json.dumps([a["id"] for a in alerts]), "sum": summary,
                      "t": datetime.now(UTC).replace(tzinfo=None)})
    audit.write("internal_note.created", actor="agent", file_id=file_id, step="internal_notes",
                result="flagged", input_ref=f"note:{note_id}",
                input_summary=f"signals={len(alerts)} source={source} visibility=accountant_only")
    return note_id

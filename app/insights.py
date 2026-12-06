"""Smart deadline radar and predictive cash flow, computed on the server from the database.

Both are explainable on purpose: every figure says where it comes from. Amounts are integer millimes inside,
TND (3 decimals) in the output for the screens. Deadline dates come from the tax calendar in
rules/config.json, whose days are still TODO(confirm): the radar says so.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import date

from sqlalchemy import text

from app import db, dms

MONTHLY_NEEDED = {"factures_achat": "Factures d'achat", "factures_vente": "Factures de vente",
                  "releves_bancaires": "Relevé bancaire"}
LABELS = {"monthly_declaration": "Déclaration mensuelle", "cnss_quarterly": "Déclaration CNSS trimestrielle",
          "annual_return": "Déclaration annuelle"}


def _prev_period(d: date) -> str:
    y, m = (d.year, d.month - 1) if d.month > 1 else (d.year - 1, 12)
    return f"{y}-{m:02d}"


def deadline_radar(client_ids: list[str], today: date | None = None) -> list[dict]:
    """Every upcoming obligation of these clients, scored by how ready the file is for it.

    readiness = documents of the period present (50 %) + monthly workflow stage (40 %) + no critical alert (10 %).
    risk: overdue / close and not ready -> critical or high; far or ready -> low."""
    today = today or date.today()
    if not client_ids:
        return []
    with db.engine().connect() as conn:
        clients = {r["id"]: dict(r) for r in conn.execute(
            text("SELECT * FROM clients WHERE id IN :c").bindparams(_expanding("c")), {"c": client_ids}).mappings()}
        docs = conn.execute(text(
            "SELECT f.client_id, d.folder, d.period FROM documents d JOIN files f ON f.id = d.file_id"
            " WHERE f.client_id IN :c AND d.status = 'present'").bindparams(_expanding("c")), {"c": client_ids}).all()
        stages = {(r[0], r[1]): r[2] for r in conn.execute(
            text("SELECT client_id, period, stage FROM client_workflow WHERE client_id IN :c")
            .bindparams(_expanding("c")), {"c": client_ids}).all()}
        crit = dict(conn.execute(text(
            "SELECT f.client_id, COUNT(*) FROM alerts a JOIN files f ON f.id = a.file_id WHERE a.status = 'open'"
            " AND a.severity = 'critical' AND f.client_id IN :c GROUP BY f.client_id").bindparams(_expanding("c")),
            {"c": client_ids}).all())
    present = defaultdict(set)
    for cid, folder, period in docs:
        root, _, sub = (folder or "").partition("/")
        if root == "02_comptabilite_mensuelle" and period:
            present[(cid, period)].add(sub)
    out = []
    for cid, c in clients.items():
        for o in dms.obligations(c, today):
            period = _prev_period(date.fromisoformat(o["due"])) if o["frequency"] == "monthly" else None
            missing = [lbl for sub, lbl in MONTHLY_NEEDED.items()
                       if period and sub not in present[(cid, period)]
                       and not (sub == "factures_vente" and c.get("regime") == "forfaitaire")]
            needed = len(MONTHLY_NEEDED) - (1 if c.get("regime") == "forfaitaire" else 0)
            docs_score = 1.0 if not period else (needed - len(missing)) / needed
            stage = stages.get((cid, period), 1) if period else 4
            readiness = round(100 * (0.5 * docs_score + 0.4 * min(stage, 5) / 5 + (0.1 if not crit.get(cid) else 0)))
            days = o["days_left"]
            done = stage >= 6
            risk = _risk(done, days, readiness)
            why = []
            if missing:
                why.append("manque : " + ", ".join(missing))
            if crit.get(cid):
                why.append(f"{crit[cid]} alerte(s) critique(s) ouverte(s)")
            if period and stage < 5:
                why.append(f"étape {stage}/7 du mois {period}")
            out.append({"clientId": cid, "companyName": c["display_name"], "key": o["key"],
                        "label": LABELS.get(o["key"], o["key"]), "period": period, "due": o["due"],
                        "daysLeft": days, "readiness": readiness, "risk": risk, "missing": missing,
                        "stage": stage, "reason": " · ".join(why) or "dossier prêt",
                        "toConfirm": o["to_confirm"]})
        # Past months: a monthly declaration whose due date passed and that is not declared (stage < 6).
        monthly = next((o for o in dms.CALENDAR["obligations"] if o["key"] == "monthly_declaration"), None)
        applies = monthly and (monthly["applies_if"] == "always" or c.get(monthly["applies_if"]))
        for ago in (2, 3) if applies else ():
            y, m = today.year, today.month - ago
            while m <= 0:
                y, m = y - 1, m + 12
            period = f"{y}-{m:02d}"
            ny, nm = (y, m + 1) if m < 12 else (y + 1, 1)
            due = date(ny, nm, min(monthly["due_day"], 28))
            stage = stages.get((cid, period))
            if due < today and stage is not None and stage < 6:
                missing = [lbl for sub, lbl in MONTHLY_NEEDED.items() if sub not in present[(cid, period)]
                           and not (sub == "factures_vente" and c.get("regime") == "forfaitaire")]
                out.append({"clientId": cid, "companyName": c["display_name"], "key": "monthly_declaration",
                            "label": LABELS["monthly_declaration"], "period": period, "due": due.isoformat(),
                            "daysLeft": (due - today).days, "readiness": round(100 * min(stage, 5) / 7),
                            "risk": "critical", "missing": missing, "stage": stage,
                            "reason": f"EN RETARD : mois {period} non déclaré (étape {stage}/7)"
                                      + (" · manque : " + ", ".join(missing) if missing else ""),
                            "toConfirm": monthly["status"].startswith("TODO")})
    order = {"critical": 0, "high": 1, "medium": 2, "low": 3, "done": 4}
    return sorted(out, key=lambda x: (order[x["risk"]], x["daysLeft"]))


def _risk(done: bool, days: int, readiness: int) -> str:
    if done:
        return "done"
    if days < 0 or (days <= 5 and readiness < 90):
        return "critical"
    if days <= 12 and readiness < 80:
        return "high"
    if days <= 30 and readiness < 70:
        return "medium"
    return "low"


def _expanding(name: str):  # noqa: ANN202
    from sqlalchemy import bindparam
    return bindparam(name, expanding=True)


def _tnd(m: float) -> str:
    """millimes -> '12 345' (TND, no decimals, space as thousands separator)."""
    return f"{m / 1000:,.0f}".replace(",", " ")


def _months_back(today: date, n: int) -> list[str]:
    y, m, out = today.year, today.month, []
    for _ in range(n):
        out.append(f"{y}-{m:02d}")
        y, m = (y, m - 1) if m > 1 else (y - 1, 12)
    return list(reversed(out))


def _add_months(period: str, k: int) -> str:
    y, m = int(period[:4]), int(period[5:7]) + k
    while m > 12:
        y, m = y + 1, m - 12
    return f"{y}-{m:02d}"


def cashflow(client_id: str, records: list[dict] | None = None, today: date | None = None) -> dict:
    """6 months of history and a 3-month forecast for one client.

    history: sales invoices (in) and purchase invoices (out) extracted by the agent, by month.
    forecast: linear trend of the last months + customer invoices still open (collected at 90 % if not yet due,
    60 % if already overdue), minus the purchase trend. A band of +/- one standard deviation of past net flows."""
    today = today or date.today()
    months = _months_back(today, 7)[:-1]  # the 6 completed months; the forecast starts with the current one
    with db.engine().connect() as conn:
        rows = conn.execute(text(
            "SELECT DATE_FORMAT(date, '%Y-%m') AS p, direction, SUM(ttc_m), COUNT(*) FROM invoices WHERE client_id = :c"
            " AND date >= :d GROUP BY p, direction"), {"c": client_id, "d": f"{months[0]}-01"}).all()
    hist = {p: {"in": 0, "out": 0} for p in months}
    rows = [tuple(r) + (1,) * (4 - len(r)) for r in rows]  # (period, direction, total, count)
    n_sales = sum(int(r[3]) for r in rows if r[0] in hist and r[1] == "sales")
    n_purch = sum(int(r[3]) for r in rows if r[0] in hist and r[1] != "sales")
    for p, direction, total, _n in rows:
        if p in hist:
            hist[p]["in" if direction == "sales" else "out"] += int(total or 0)
    nets = [hist[p]["in"] - hist[p]["out"] for p in months]
    ins = [hist[p]["in"] for p in months]
    outs = [hist[p]["out"] for p in months]

    def trend(values: list[int], k: int) -> int:
        pts = [(i, v) for i, v in enumerate(values) if v]
        if len(pts) < 2:
            return pts[-1][1] if pts else 0
        n = len(pts)
        mx, my = sum(i for i, _ in pts) / n, sum(v for _, v in pts) / n
        var = sum((i - mx) ** 2 for i, _ in pts) or 1
        slope = sum((i - mx) * (v - my) for i, v in pts) / var
        return max(0, round(my + slope * (len(values) - 1 + k - mx)))

    receivable = defaultdict(int)
    overdue_m = 0
    n_open = n_overdue = 0
    open_m = 0
    for r in records or []:
        if r.get("kind", "invoice") != "invoice" or r.get("clientId") != client_id:
            continue
        bal = round(float(r.get("remainingBalance") or 0) * 1000)
        if bal <= 0 or r.get("status") in ("paid", "cancelled", "draft"):
            continue
        n_open += 1
        open_m += bal
        due_day = str(r.get("dueDate") or "")[:10] or today.isoformat()
        due = due_day[:7]
        if due_day < today.isoformat():
            overdue_m += bal
            n_overdue += 1
            receivable[_add_months(months[-1], 1)] += bal * 60 // 100
        else:
            receivable[max(due, _add_months(months[-1], 1))] += bal * 90 // 100
    mean = sum(nets) / len(nets)
    sd = round((sum((x - mean) ** 2 for x in nets) / len(nets)) ** 0.5)
    forecast = []
    for k in (1, 2, 3):
        p = _add_months(months[-1], k)
        inflow = trend(ins, k) + receivable.get(p, 0)
        outflow = trend(outs, k)
        forecast.append({"month": p, "inflow": inflow / 1000, "outflow": outflow / 1000,
                         "net": (inflow - outflow) / 1000, "low": (inflow - outflow - sd) / 1000,
                         "high": (inflow - outflow + sd) / 1000})
    warn = [f["month"] for f in forecast if f["low"] < 0]
    return {"clientId": client_id,
            "history": [{"month": p, "inflow": hist[p]["in"] / 1000, "outflow": hist[p]["out"] / 1000,
                         "net": (hist[p]["in"] - hist[p]["out"]) / 1000} for p in months],
            "forecast": forecast, "overdueReceivables": overdue_m / 1000,
            "basis": [
                f"{n_sales} facture(s) de vente et {n_purch} facture(s) d'achat lues par l'agent sur "
                f"{months[0]} → {months[-1]} ({sum(1 for x in ins if x)} mois avec ventes)",
                f"Encaissements moyens : {_tnd(sum(ins) / 6)} TND/mois · décaissements moyens : "
                f"{_tnd(sum(outs) / 6)} TND/mois",
                f"{n_open} facture(s) client ouverte(s) pour {_tnd(open_m)} TND, dont {n_overdue} échue(s) "
                f"({_tnd(overdue_m)} TND), comptée(s) à 60 %",
                f"Fourchette : ± 1 écart-type des soldes mensuels passés ({_tnd(sd)} TND)",
            ],
            "alert": (f"Risque de trésorerie négative en {', '.join(warn)}" if warn else ""),
            "method": "Tendance linéaire des 6 derniers mois clos (factures lues par l'agent) + créances clients ouvertes "
                      "(90 % si non échues, 60 % si en retard). Bande : ± 1 écart-type des flux passés."}

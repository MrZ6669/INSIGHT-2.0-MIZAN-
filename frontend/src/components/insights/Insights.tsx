import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Area, Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CheckCircle2, Clock, Radar, Scale, TrendingUp } from 'lucide-react';
import { useApp, type Cashflow, type RadarItem } from '../../context/AppContext';
import { Card } from '../ui/Card';

// Everything shown here is computed by the server (app/insights.py, workspace._legal_points): the screens only display.

const RISK: Record<RadarItem['risk'], { label: string; cls: string; Icon: React.ElementType }> = {
  critical: { label: 'Critique', cls: 'bg-[#FEE2E2] text-[#B91C1C]', Icon: AlertTriangle },
  high: { label: 'Élevé', cls: 'bg-[#FFEDD5] text-[#C2410C]', Icon: AlertTriangle },
  medium: { label: 'Moyen', cls: 'bg-[#FEF3C7] text-[#A16207]', Icon: Clock },
  low: { label: 'Faible', cls: 'bg-[#DCFCE7] text-[#15803D]', Icon: CheckCircle2 },
  done: { label: 'Déposé', cls: 'bg-slate-100 text-[#475569]', Icon: CheckCircle2 },
};

const days = (n: number) => (n < 0 ? `${-n} j de retard` : n === 0 ? "aujourd'hui" : `J-${n}`);

export const DeadlineRadar: React.FC<{ clientId?: string; limit?: number; compact?: boolean }> = ({ clientId, limit = 8, compact }) => {
  const { deadlineRadar } = useApp();
  const navigate = useNavigate();
  const items = deadlineRadar.filter((r) => !clientId || r.clientId === clientId).slice(0, limit);
  const atRisk = items.filter((r) => r.risk === 'critical' || r.risk === 'high').length;
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radar className="h-4 w-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">Radar des échéances</h3>
        </div>
        <span className="text-xs text-[#64748B]">{atRisk} à risque · {items.length} suivies</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-[#64748B]">Aucune échéance à venir.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((r, i) => {
            const k = RISK[r.risk];
            return (
              <li key={`${r.clientId}-${r.key}-${r.period}-${i}`}
                className="rounded-xl border border-slate-200/80 p-3 hover:border-[#2563EB]/50 cursor-pointer"
                onClick={() => navigate(clientId && compact ? '/client/obligations'
                  : `/client-files?client=${r.clientId}${r.period ? `&period=${r.period}` : ''}`)}>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0F172A]">
                      {r.label}{r.period ? ` · ${r.period}` : ''}{!clientId && <span className="font-normal text-[#64748B]"> — {r.companyName}</span>}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Échéance {r.due} · {days(r.daysLeft)}{r.toConfirm ? ' · date à confirmer' : ''}
                    </p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${k.cls}`}>
                    <k.Icon className="h-3 w-3" />{k.label}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 flex-1 rounded-full bg-slate-100" role="meter" aria-valuenow={r.readiness} aria-valuemin={0} aria-valuemax={100} aria-label="Préparation">
                    <div className="h-1.5 rounded-full bg-[#2563EB]" style={{ width: `${r.readiness}%` }} />
                  </div>
                  <span className="w-20 text-end text-[11px] text-[#0F172A]">{r.readiness} % prêt</span>
                </div>
                {r.reason && <p className="mt-1 text-[11px] text-[#64748B]">{r.reason}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};

const tnd = (v: number) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} TND`;

export const CashflowForecast: React.FC<{ clientId?: string }> = ({ clientId }) => {
  const { cashflow, clientCompanies } = useApp();
  const ids = Object.keys(cashflow);
  const [picked, setPicked] = useState<string>('');
  const id = clientId || picked || ids[0];
  const cf: Cashflow | undefined = id ? cashflow[id] : undefined;
  const [table, setTable] = useState(false);
  if (!cf) return null;
  const data = [
    ...cf.history.map((h) => ({ month: h.month, actual: h.net })),
    ...cf.forecast.map((f) => ({ month: f.month, forecast: f.net, band: [f.low ?? f.net, f.high ?? f.net] as [number, number] })),
  ];
  const last = cf.history[cf.history.length - 1];
  if (last) Object.assign(data[cf.history.length - 1], { forecast: last.net }); // join the line to the last actual
  const next = cf.forecast[0];
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#0D9488]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">Trésorerie prévisionnelle (solde net mensuel)</h3>
        </div>
        <div className="flex items-center gap-2">
          {!clientId && ids.length > 1 && (
            <select value={id} onChange={(e) => setPicked(e.target.value)} aria-label="Client"
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs">
              {ids.map((c) => <option key={c} value={c}>{clientCompanies.find((x) => x.id === c)?.name ?? c}</option>)}
            </select>
          )}
          <button onClick={() => setTable((t) => !t)} className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-[#475569] hover:border-[#2563EB]">
            {table ? 'Graphique' : 'Tableau'}
          </button>
        </div>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-[#F8FAFC] p-2"><p className="text-[10px] text-[#64748B]">Mois prochain</p><p className="text-sm font-semibold text-[#0F172A]">{next ? tnd(next.net) : '—'}</p></div>
        <div className="rounded-lg bg-[#F8FAFC] p-2"><p className="text-[10px] text-[#64748B]">Fourchette</p><p className="text-xs font-semibold text-[#0F172A]">{next ? `${tnd(next.low ?? 0)} / ${tnd(next.high ?? 0)}` : '—'}</p></div>
        <div className="rounded-lg bg-[#F8FAFC] p-2"><p className="text-[10px] text-[#64748B]">Créances échues</p><p className="text-sm font-semibold text-[#0F172A]">{tnd(cf.overdueReceivables)}</p></div>
      </div>
      {cf.alert && (
        <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-[#FEF3C7] px-2 py-1.5 text-[11px] text-[#92400E]">
          <AlertTriangle className="h-3.5 w-3.5" />{cf.alert}
        </p>
      )}
      {table ? (
        <table className="w-full text-xs">
          <thead><tr className="text-[#64748B]"><th className="text-start">Mois</th><th className="text-end">Entrées</th><th className="text-end">Sorties</th><th className="text-end">Net</th></tr></thead>
          <tbody>
            {[...cf.history.map((h) => ({ ...h, f: false })), ...cf.forecast.map((f) => ({ ...f, f: true }))].map((r) => (
              <tr key={r.month} className="border-t border-slate-100 text-[#0F172A]">
                <td>{r.month}{r.f ? ' (prévision)' : ''}</td><td className="text-end">{tnd(r.inflow)}</td>
                <td className="text-end">{tnd(r.outflow)}</td><td className="text-end font-semibold">{tnd(r.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} width={56}
                tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} />
              <Tooltip formatter={(v: unknown, name: unknown) => {
                const val = Array.isArray(v) ? `${tnd(v[0])} – ${tnd(v[1])}` : tnd(Number(v));
                return [val, name === 'actual' ? 'Réel' : name === 'forecast' ? 'Prévision' : 'Fourchette'];
              }} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
              <Area dataKey="band" stroke="none" fill="#0D9488" fillOpacity={0.12} isAnimationActive={false} />
              <Bar dataKey="actual" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Line dataKey="forecast" stroke="#0D9488" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 4 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#475569]">
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-[#2563EB]" />Réel</span>
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-4 border-t-2 border-dashed border-[#0D9488]" />Prévision</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-4 rounded-sm bg-[#0D9488]/15" />Fourchette</span>
      </div>
      <div className="mt-2 rounded-lg bg-[#F8FAFC] p-2.5">
        <p className="text-[11px] font-semibold text-[#0F172A]">Sur quoi repose cette prévision</p>
        <ul className="mt-1 list-disc space-y-0.5 ps-4 text-[11px] text-[#475569]">
          {(cf.basis ?? []).map((b) => <li key={b}>{b}</li>)}
        </ul>
        <p className="mt-1 text-[10px] text-[#94A3B8]">{cf.method}</p>
      </div>
    </Card>
  );
};

export const LegalPointsPanel: React.FC = () => {
  const { legalPoints } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState<string | null>(null);
  if (legalPoints.length === 0) return null;
  const cur = legalPoints.find((p) => p.key === open);
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <Scale className="h-4 w-4 text-[#172554]" />
        <h3 className="text-sm font-semibold text-[#0F172A]">Cadre juridique tunisien appliqué par l'agent</h3>
      </div>
      <div className={`grid gap-3 ${legalPoints.length > 1 ? 'md:grid-cols-3' : ''}`}>
        {legalPoints.map((p) => (
          <button key={p.key} onClick={() => (p.items ? setOpen(open === p.key ? null : p.key) : navigate(p.route))}
            aria-expanded={open === p.key}
            className={`rounded-xl border p-3 text-start hover:border-[#2563EB]/50 ${open === p.key ? 'border-[#2563EB] ring-1 ring-[#2563EB]/30' : 'border-slate-200/80'}`}>
            <p className="text-xs font-semibold text-[#0F172A]">{p.title}</p>
            <p className="mt-0.5 text-[11px] text-[#475569]">{p.text}{p.article ? ` · ${p.article}` : ''}</p>
            <p className="mt-2 text-[11px] text-[#0F172A]">{p.rule}</p>
            <p className="mt-2 text-[11px] text-[#64748B]">Où : {p.where}</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
              {p.alertsTotal > 0 && <span className="rounded-full bg-[#FEE2E2] px-2 py-0.5 text-[#B91C1C]">{p.alertsOpen} alerte(s) ouverte(s) / {p.alertsTotal}</span>}
              {p.clientsTotal !== undefined && <span className="rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[#1D4ED8]">{p.clientsReady}/{p.clientsTotal} client(s) sur El Fatoora</span>}
              {p.status && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[#475569]">{p.status}</span>}
            </div>
            {p.items && <p className="mt-2 text-[11px] font-semibold text-[#2563EB]">{open === p.key ? 'Masquer le détail' : 'Voir les dossiers concernés'}</p>}
          </button>
        ))}
      </div>
      {cur && (
        <div className="mt-4 grid gap-4 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <p className="mb-2 text-xs font-semibold text-[#0F172A]">Conformité par client</p>
            <ul className="space-y-1.5">
              {(cur.clients ?? []).map((c) => (
                <li key={c.clientId}>
                  <button onClick={() => navigate(`/client-files?client=${c.clientId}`)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200/80 px-3 py-2 text-start text-xs hover:border-[#2563EB]/50">
                    <span className="font-medium text-[#0F172A]">{c.client}</span>
                    <span className={`inline-flex items-center gap-1 ${c.ok ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                      {c.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertTriangle className="h-3.5 w-3.5" />}{c.detail}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-3">
            <p className="mb-2 text-xs font-semibold text-[#0F172A]">Demandes concernées ({cur.items?.length ?? 0})</p>
            {(cur.items ?? []).length === 0 ? (
              <p className="text-xs text-[#64748B]">Aucune demande ne déclenche cette règle pour le moment.</p>
            ) : (
              <ul className="space-y-1.5">
                {(cur.items ?? []).map((i) => (
                  <li key={i.id}>
                    <button onClick={() => navigate(`/anomalies?client=${i.clientId}`)}
                      className="w-full rounded-lg border border-slate-200/80 px-3 py-2 text-start text-xs hover:border-[#2563EB]/50">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">{i.client} · {i.label}</span>
                        <span className={i.status === 'resolved' ? 'text-[#15803D]' : 'text-[#B91C1C]'}>{i.status === 'resolved' ? 'Traitée' : 'À traiter'}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        {[i.document && `Pièce ${i.document}`, i.amount != null && `${i.amount.toLocaleString('fr-FR')} TND`, i.date.slice(0, 10)].filter(Boolean).join(' · ')}
                      </p>
                      {i.action && <p className="mt-0.5 text-[11px] text-[#0F172A]">→ {i.action}</p>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Card>
  );
};

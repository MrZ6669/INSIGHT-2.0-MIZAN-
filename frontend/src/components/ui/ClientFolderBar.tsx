import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Folder, FolderOpen, Layers } from 'lucide-react';
import { useApp } from '../../context/AppContext';

type ClientScoped = { clientId?: string | null; client?: string; clientName?: string; companyName?: string };

/** One folder per client company. The choice lives in the URL (?client=...), so it follows the accountant
 *  from Anomalies to Documents, Analysis, Reconciliation, Requests and Validation. */
export function useClientFolder() {
  const [params, setParams] = useSearchParams();
  const { clientCompanies } = useApp();
  // The URL wins; otherwise the folder chosen last in this browser tab (sidebar links carry no query).
  const fromUrl = params.get('client');
  const clientId = fromUrl ?? sessionStorage.getItem('mizan.clientFolder') ?? '';
  const company = clientCompanies.find((c) => c.id === clientId);
  const belongs = (x: ClientScoped) =>
    !clientId ||
    x.clientId === clientId ||
    (!x.clientId && !!company && [x.client, x.clientName, x.companyName].includes(company.name));
  return {
    clientId,
    company,
    select: (id: string) => {
      sessionStorage.setItem('mizan.clientFolder', id);
      const next = new URLSearchParams(params);
      next.set('client', id);
      setParams(next, { replace: true });
    },
    filter: <T extends ClientScoped>(items: T[]): T[] => (clientId ? items.filter(belongs) : items),
    belongs,
  };
}

export const ClientFolderBar: React.FC<{
  items: ClientScoped[];
  folder: ReturnType<typeof useClientFolder>;
  /** Optional second count per folder, e.g. open critical alerts. */
  flag?: (x: ClientScoped) => boolean;
}> = ({ items, folder, flag }) => {
  const { clientCompanies, language } = useApp();
  const tr = (fr: string, en: string, ar: string) => (language === 'en' ? en : language === 'ar' ? ar : fr);
  const folders = useMemo(() => {
    const byId = (id: string, name: string) =>
      items.filter((x) => x.clientId === id || (!x.clientId && [x.client, x.clientName, x.companyName].includes(name)));
    const list = clientCompanies.map((c) => {
      const mine = byId(c.id, c.name);
      return { id: c.id, name: c.name, count: mine.length, flagged: flag ? mine.filter(flag).length : 0 };
    });
    const known = new Set(list.flatMap((f) => [f.id, f.name]));
    const other = items.filter((x) => !known.has(x.clientId ?? '') && !known.has(x.client ?? x.clientName ?? ''));
    return { list: list.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)), other: other.length };
  }, [items, clientCompanies, flag]);

  const chip = (active: boolean) =>
    `flex min-w-[150px] max-w-[240px] items-center gap-2 rounded-xl border px-3 py-2 text-start text-xs transition-colors ${
      active ? 'border-[#172554] bg-[#172554] text-white' : 'border-slate-200 bg-white text-[#0F172A] hover:border-[#3B82F6]'
    }`;

  return (
    <nav aria-label={tr('Dossiers clients', 'Client folders', 'ملفات الحرفاء')} className="flex gap-2 overflow-x-auto pb-1">
      <button type="button" onClick={() => folder.select('')} className={chip(!folder.clientId)} aria-pressed={!folder.clientId}>
        <Layers className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate font-semibold">{tr('Tous les clients', 'All clients', 'كل الحرفاء')}</span>
        <span className="rounded-full bg-black/10 px-1.5 text-[10px] font-bold">{items.length}</span>
      </button>
      {folders.list.map((f) => {
        const active = folder.clientId === f.id;
        const Icon = active ? FolderOpen : Folder;
        return (
          <button key={f.id} type="button" onClick={() => folder.select(active ? '' : f.id)} className={chip(active)}
            aria-pressed={active} title={f.name}>
            <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#93C5FD]' : 'text-[#F59E0B]'}`} />
            <span className="flex-1 truncate font-medium">{f.name}</span>
            {f.flagged > 0 && (
              <span className="rounded-full bg-[#DC2626] px-1.5 text-[10px] font-bold text-white">{f.flagged}</span>
            )}
            <span className={`rounded-full px-1.5 text-[10px] font-bold ${active ? 'bg-white/20' : 'bg-slate-100 text-[#64748B]'}`}>
              {f.count}
            </span>
          </button>
        );
      })}
      {folders.other > 0 && !folder.clientId && (
        <span className="flex items-center whitespace-nowrap px-2 text-[11px] text-[#64748B]">
          + {folders.other} {tr('sans client identifié', 'without an identified client', 'بدون حريف محدد')}
        </span>
      )}
    </nav>
  );
};

/** A stable colour per client, so two clients' cards never look alike. Display only. */
const PALETTE = ['#2563EB', '#7C3AED', '#0D9488', '#D97706', '#DB2777', '#4F46E5', '#059669', '#B45309'];
export function clientColor(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Items grouped by client, biggest group first; items without a client go last. */
export function groupByClient<T>(items: T[], key: (x: T) => { id: string; name: string }) {
  const groups = new Map<string, { id: string; name: string; items: T[] }>();
  for (const x of items) {
    const k = key(x);
    const id = k.id || k.name || '—';
    if (!groups.has(id)) groups.set(id, { id, name: k.name || '—', items: [] });
    groups.get(id)!.items.push(x);
  }
  return [...groups.values()].sort(
    (a, b) => Number(a.name === '—') - Number(b.name === '—') || b.items.length - a.items.length || a.name.localeCompare(b.name)
  );
}

export const ClientChip: React.FC<{ id: string; name: string; className?: string }> = ({ id, name, className = '' }) => {
  const color = clientColor(id || name);
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${className}`}
      style={{ color, backgroundColor: `${color}14`, border: `1px solid ${color}33` }}
      title={name}
    >
      <Folder className="h-3 w-3 shrink-0" />
      <span className="truncate">{name || '—'}</span>
    </span>
  );
};

export const ClientSection: React.FC<{
  id: string;
  name: string;
  count: number;
  flagged?: number;
  flaggedLabel?: string;
  children: React.ReactNode;
}> = ({ id, name, count, flagged = 0, flaggedLabel, children }) => {
  const [open, setOpen] = React.useState(true);
  const color = clientColor(id || name);
  return (
    <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden" style={{ borderTop: `3px solid ${color}` }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-start hover:bg-slate-50"
      >
        {open ? <FolderOpen className="h-4 w-4 shrink-0" style={{ color }} /> : <Folder className="h-4 w-4 shrink-0" style={{ color }} />}
        <span className="flex-1 truncate text-sm font-semibold text-[#0F172A]">{name || '—'}</span>
        {flagged > 0 && (
          <span className="rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-bold text-white">
            {flagged} {flaggedLabel}
          </span>
        )}
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#64748B]">{count}</span>
        <span className="text-xs text-slate-400">{open ? '▾' : '▸'}</span>
      </button>
      {open && <div className="border-t border-slate-100 bg-[#F8FAFC] p-3">{children}</div>}
    </section>
  );
};

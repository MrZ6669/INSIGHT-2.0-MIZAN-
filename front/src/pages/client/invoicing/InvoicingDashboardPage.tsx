import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertOctagon,
  ArrowRight,
  BookOpen,
  CreditCard,
  FileCheck2,
  FilePlus2,
  Package,
  Receipt,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { formatCompactTND, formatTND } from '../../../utils/formatters';

export const InvoicingDashboardPage: React.FC = () => {
  const {
    language,
    currentUser,
    salesInvoices,
    salesQuotes,
    deliveryNotes,
    creditNotes,
    commercialCustomers,
    catalogProducts,
  } = useApp();
  const navigate = useNavigate();

  const clientId = currentUser?.clientId || 'comp-carthage';

  const myInvoices = useMemo(
    () => salesInvoices.filter((i) => i.clientId === clientId),
    [salesInvoices, clientId]
  );
  const myQuotes = useMemo(
    () => salesQuotes.filter((q) => q.clientId === clientId),
    [salesQuotes, clientId]
  );
  const myDeliveryNotes = useMemo(
    () => deliveryNotes.filter((d) => d.clientId === clientId),
    [deliveryNotes, clientId]
  );
  const myCreditNotes = useMemo(
    () => creditNotes.filter((c) => c.clientId === clientId),
    [creditNotes, clientId]
  );

  const nonDraftInvoices = useMemo(
    () => myInvoices.filter((i) => i.status !== 'draft' && i.status !== 'cancelled'),
    [myInvoices]
  );
  const totalInvoicedTtc = nonDraftInvoices.reduce((s, i) => s + i.totalTtc, 0);
  const totalCollected = nonDraftInvoices.reduce((s, i) => s + i.amountPaid, 0);
  const totalOutstanding = nonDraftInvoices.reduce((s, i) => s + i.remainingBalance, 0);
  const overdueInvoices = nonDraftInvoices.filter((i) => i.status === 'overdue');

  const monthlySeries = useMemo(() => {
    const buckets = new Map<string, { month: string; facture: number; encaisse: number }>();
    for (const inv of nonDraftInvoices) {
      const ym = inv.issueDate.slice(0, 7);
      const prev = buckets.get(ym) || { month: ym, facture: 0, encaisse: 0 };
      prev.facture += inv.totalTtc;
      prev.encaisse += inv.amountPaid;
      buckets.set(ym, prev);
    }
    return Array.from(buckets.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [nonDraftInvoices]);

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Facturation & Ventes — {currentUser?.companyName || 'Entreprise'}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Créez vos devis, bons de livraison, factures et avoirs tunisiens avec synchronisation automatique vers votre comptable.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={() => navigate('/client/invoicing/quotes')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <FileCheck2 className="h-4 w-4 text-[#7C3AED]" />
            <span>Devis ({myQuotes.length})</span>
          </button>
          <button
            onClick={() => navigate('/client/invoicing/new')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A] shadow-sm"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>Nouvelle facture</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">Chiffre d’affaires TTC</p>
            <p className="mt-1 text-xl font-bold text-[#172554] tabular-nums">
              {formatTND(totalInvoicedTtc, language)}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">{nonDraftInvoices.length} facture(s) émise(s)</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#3B82F6]">
            <TrendingUp className="h-5 w-5" />
          </div>
        </Card>

        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">Montant encaissé</p>
            <p className="mt-1 text-xl font-bold text-[#16A34A] tabular-nums">
              {formatTND(totalCollected, language)}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">Virements, chèques & espèces</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#16A34A]">
            <CreditCard className="h-5 w-5" />
          </div>
        </Card>

        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">Créances en attente</p>
            <p className="mt-1 text-xl font-bold text-[#D97706] tabular-nums">
              {formatTND(totalOutstanding, language)}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">Soldes restants à recouvrer</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#D97706]">
            <Receipt className="h-5 w-5" />
          </div>
        </Card>

        <Card padding="sm" className="flex items-center justify-between">
          <div>
            <p className="text-xs text-[#64748B]">Factures en retard</p>
            <p className="mt-1 text-xl font-bold text-[#DC2626] tabular-nums">
              {overdueInvoices.length}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {myDeliveryNotes.length} BL · {myCreditNotes.length} avoir(s)
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-[#DC2626]">
            <AlertOctagon className="h-5 w-5" />
          </div>
        </Card>
      </div>

      {/* Quick Module Shortcuts */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        {[
          { label: 'Factures de vente', sub: `${myInvoices.length} docs`, route: '/client/invoicing/invoices', icon: Receipt },
          { label: 'Clients commerciaux', sub: `${commercialCustomers.filter((c) => c.clientId === clientId).length} fiches`, route: '/client/invoicing/customers', icon: Users },
          { label: 'Produits & Services', sub: `${catalogProducts.filter((p) => p.clientId === clientId).length} articles`, route: '/client/invoicing/products', icon: Package },
          { label: 'Journal des ventes', sub: 'Export & TVA', route: '/client/invoicing/journal', icon: BookOpen },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.route}
              onClick={() => navigate(tile.route)}
              className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-start hover:border-[#3B82F6] transition-all shadow-sm"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#172554]">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#0F172A]">{tile.label}</p>
                  <p className="text-[11px] text-[#64748B]">{tile.sub}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 rtl:rotate-180" />
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Revenus & Encaissements</h2>
              <p className="text-xs text-[#64748B]">Évolution mensuelle (TND TTC)</p>
            </div>
            <button
              onClick={() => navigate('/client/invoicing/journal')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              Ouvrir journal
            </button>
          </div>
          {monthlySeries.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#64748B]">
              Émettez votre première facture pour visualiser vos revenus mensuels.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tickFormatter={(v) => formatCompactTND(Number(v))} tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip formatter={(val) => formatTND(Number(val), language)} />
                  <Bar dataKey="facture" name="Facturé TTC" fill="#172554" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="encaisse" name="Encaissé" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-[#0F172A]">Dernières factures de vente</h2>
            <button
              onClick={() => navigate('/client/invoicing/invoices')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              Tout voir
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {myInvoices.slice(0, 5).map((inv) => (
              <div key={inv.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-mono font-semibold text-[#172554]">
                    {inv.number} · <span className="font-sans text-[#0F172A]">{inv.customerName}</span>
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {inv.issueDate} · Échéance {inv.dueDate}
                  </p>
                </div>
                <div className="text-end shrink-0">
                  <p className="font-semibold tabular-nums text-[#0F172A]">
                    {formatTND(inv.totalTtc, language)}
                  </p>
                  <Badge
                    variant={
                      inv.status === 'paid'
                        ? 'success'
                        : inv.status === 'partially_paid'
                        ? 'primary'
                        : inv.status === 'overdue'
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {inv.status === 'paid'
                      ? 'Payée'
                      : inv.status === 'partially_paid'
                      ? 'Partiel'
                      : inv.status === 'overdue'
                      ? 'En retard'
                      : inv.status === 'draft'
                      ? 'Brouillon'
                      : 'Émise'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

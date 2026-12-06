import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  Edit3,
  Eye,
  FilePlus2,
  Search,
  Send,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import {
  InvoiceA4PreviewModal,
  type PrintableDocumentData,
} from '../../../components/invoicing/InvoiceA4PreviewModal';
import { formatTND } from '../../../utils/formatters';
import type { InvoiceStatus, PaymentMethod, SalesInvoice } from '../../../types';

export const SalesInvoicesPage: React.FC = () => {
  const {
    language,
    currentUser,
    clientCompanies,
    salesInvoices,
    getClientInvoicingSettings,
    updateSalesInvoice,
    recordInvoicePayment,
  } = useApp();
  const navigate = useNavigate();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const settings = getClientInvoicingSettings(clientId);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | InvoiceStatus>('all');
  const [previewTarget, setPreviewTarget] = useState<SalesInvoice | null>(null);
  const [payTarget, setPayTarget] = useState<SalesInvoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('virement');
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState('2026-12-06');

  const myInvoices = useMemo(
    () =>
      salesInvoices.filter((inv) => {
        if (inv.clientId !== clientId) return false;
        if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          inv.number.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          (inv.reference || '').toLowerCase().includes(q)
        );
      }),
    [salesInvoices, clientId, statusFilter, search]
  );

  const openPayModal = (inv: SalesInvoice) => {
    setPayTarget(inv);
    setPayAmount(String(inv.remainingBalance || inv.totalTtc));
    setPayMethod('virement');
    setPayRef(`REG-${inv.number}`);
    setPayDate(new Date().toISOString().slice(0, 10));
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    recordInvoicePayment({
      clientId,
      invoiceId: payTarget.id,
      amountTnd: Number(payAmount) || 0,
      method: payMethod,
      date: payDate,
      reference: payRef,
    });
    setPayTarget(null);
  };

  const renderStatus = (st: InvoiceStatus) => {
    if (st === 'paid') return <Badge variant="success">Payée</Badge>;
    if (st === 'partially_paid') return <Badge variant="primary">Paiement partiel</Badge>;
    if (st === 'overdue') return <Badge variant="danger">En retard</Badge>;
    if (st === 'draft') return <Badge variant="neutral">Brouillon</Badge>;
    if (st === 'cancelled') return <Badge variant="danger">Annulée</Badge>;
    return <Badge variant="warning">Émise</Badge>;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Factures de vente
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Toutes vos factures émises sont classées automatiquement dans votre dossier comptable GED.
          </p>
        </div>
        <button
          onClick={() => navigate('/client/invoicing/new')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          <FilePlus2 className="h-4 w-4" />
          <span>Créer une facture</span>
        </button>
      </div>

      <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher n° facture, client, référence..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | InvoiceStatus)}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
        >
          <option value="all">Tous les statuts</option>
          <option value="draft">Brouillon</option>
          <option value="sent">Émise</option>
          <option value="partially_paid">Paiement partiel</option>
          <option value="paid">Payée</option>
          <option value="overdue">En retard</option>
        </select>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                <th className="px-4 py-3 text-start">N° Facture</th>
                <th className="px-4 py-3 text-start">Client</th>
                <th className="px-4 py-3 text-start">Date / Échéance</th>
                <th className="px-4 py-3 text-end">Total TTC</th>
                <th className="px-4 py-3 text-end">Reste dû</th>
                <th className="px-4 py-3 text-start">Statut</th>
                <th className="px-4 py-3 text-start">Comptable</th>
                <th className="px-4 py-3 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myInvoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172554]">
                    {inv.number}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{inv.customerName}</p>
                    <p className="text-[11px] font-mono text-[#64748B]">
                      {inv.customerMatriculeFiscal || '—'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="tabular-nums">{inv.issueDate}</p>
                    <p className="text-[11px] text-[#64748B] tabular-nums">Éch. {inv.dueDate}</p>
                  </td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums">
                    {formatTND(inv.totalTtc, language)}
                  </td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums text-[#D97706]">
                    {formatTND(inv.remainingBalance, language)}
                  </td>
                  <td className="px-4 py-3">{renderStatus(inv.status)}</td>
                  <td className="px-4 py-3">
                    <Badge variant={inv.accountantReviewed ? 'success' : 'neutral'}>
                      {inv.accountantReviewed ? 'Vérifiée' : inv.linkedClientFileId ? 'Transmise GED' : 'Brouillon'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        onClick={() => setPreviewTarget(inv)}
                        title="Aperçu A4 & Impression"
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => navigate(`/client/invoicing/edit/${inv.id}`)}
                        title="Modifier"
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {inv.status === 'draft' && (
                        <button
                          onClick={() => updateSalesInvoice(inv.id, { status: 'sent' })}
                          title="Émettre et transmettre au comptable"
                          className="rounded-lg p-1.5 text-[#3B82F6] hover:bg-blue-50"
                        >
                          <Send className="h-4 w-4" />
                        </button>
                      )}
                      {inv.status !== 'paid' && inv.status !== 'draft' && (
                        <>
                          <button
                            onClick={() => openPayModal(inv)}
                            title="Enregistrer un paiement"
                            className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50"
                          >
                            <CreditCard className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() =>
                              recordInvoicePayment({
                                clientId,
                                invoiceId: inv.id,
                                amountTnd: inv.remainingBalance,
                                method: 'virement',
                                date: new Date().toISOString().slice(0, 10),
                                reference: `SOLDE-${inv.number}`,
                              })
                            }
                            title="Marquer comme payée"
                            className="rounded-lg p-1.5 text-[#16A34A] hover:bg-emerald-50"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {myInvoices.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#64748B]">
                    Aucune facture trouvée pour ces critères.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <InvoiceA4PreviewModal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        company={company}
        settings={settings}
        doc={
          previewTarget
            ? ({
                docTypeLabel: 'Facture de vente',
                number: previewTarget.number,
                statusLabel: previewTarget.status,
                issueDate: previewTarget.issueDate,
                secondaryDateLabel: 'Échéance',
                secondaryDate: previewTarget.dueDate,
                reference: previewTarget.reference,
                paymentTerms: previewTarget.paymentTerms,
                customerName: previewTarget.customerName,
                customerAddress: previewTarget.customerAddress,
                customerMatriculeFiscal: previewTarget.customerMatriculeFiscal,
                customerPhone: previewTarget.customerPhone,
                customerEmail: previewTarget.customerEmail,
                items: previewTarget.items,
                timbreFiscal: previewTarget.timbreFiscal,
                amountPaid: previewTarget.amountPaid,
                remainingBalance: previewTarget.remainingBalance,
                notes: previewTarget.notes,
              } satisfies PrintableDocumentData)
            : null
        }
      />

      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Enregistrer un paiement — ${payTarget?.number || ''}`}
        subtitle={`Reste à payer : ${formatTND(payTarget?.remainingBalance || 0, language)}`}
      >
        <form onSubmit={handlePaymentSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Montant reçu (TND)</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                max={payTarget?.remainingBalance || undefined}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Mode de règlement</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                <option value="virement">Virement bancaire</option>
                <option value="cheque">Chèque</option>
                <option value="especes">Espèces</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Date de paiement</label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Référence</label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#16A34A] px-4 py-2 font-semibold text-white hover:bg-emerald-700"
            >
              Valider le règlement
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

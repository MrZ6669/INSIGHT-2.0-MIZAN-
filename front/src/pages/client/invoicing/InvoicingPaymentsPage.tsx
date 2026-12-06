import React, { useMemo, useState } from 'react';
import { CreditCard, Plus } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { formatTND } from '../../../utils/formatters';
import type { PaymentMethod } from '../../../types';

export const InvoicingPaymentsPage: React.FC = () => {
  const { language, currentUser, salesInvoices, invoicePayments, recordInvoicePayment } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const [tab, setTab] = useState<'payments' | 'outstanding' | 'overdue' | 'paid'>('payments');
  const [modalOpen, setModalOpen] = useState(false);

  const myInvoices = useMemo(
    () => salesInvoices.filter((i) => i.clientId === clientId && i.status !== 'draft'),
    [salesInvoices, clientId]
  );
  const myPayments = useMemo(
    () => invoicePayments.filter((p) => p.clientId === clientId),
    [invoicePayments, clientId]
  );
  const payableInvoices = myInvoices.filter((i) => i.remainingBalance > 0.001);

  const [selectedInvId, setSelectedInvId] = useState(payableInvoices[0]?.id || '');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('virement');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  const openModal = (invId?: string) => {
    const targetId = invId || payableInvoices[0]?.id || '';
    const inv = myInvoices.find((i) => i.id === targetId);
    setSelectedInvId(targetId);
    setAmount(inv ? String(inv.remainingBalance) : '');
    setMethod('virement');
    setReference(inv ? `VIR-${inv.number}` : '');
    setNotes('');
    setModalOpen(true);
  };

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvId) return;
    recordInvoicePayment({
      clientId,
      invoiceId: selectedInvId,
      amountTnd: Number(amount) || 0,
      method,
      date,
      reference,
      notes,
    });
    setModalOpen(false);
  };

  const methodLabel = (m: PaymentMethod) =>
    m === 'especes' ? 'Espèces' : m === 'cheque' ? 'Chèque' : 'Virement bancaire';

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Paiements & Recouvrement
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Enregistrez les règlements par espèces, virement ou chèque et suivez les soldes partiels ou en retard.
          </p>
        </div>
        <button
          disabled={payableInvoices.length === 0}
          onClick={() => openModal()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
        >
          <Plus className="h-4 w-4" />
          <span>Enregistrer un encaissement</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {[
          { id: 'payments', label: `Encaissements (${myPayments.length})` },
          { id: 'outstanding', label: `En attente (${payableInvoices.length})` },
          {
            id: 'overdue',
            label: `En retard (${myInvoices.filter((i) => i.status === 'overdue').length})`,
          },
          { id: 'paid', label: `Soldées (${myInvoices.filter((i) => i.status === 'paid').length})` },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as typeof tab)}
            className={`rounded-xl px-3.5 py-2 font-semibold transition-colors ${
              tab === item.id
                ? 'bg-[#172554] text-white'
                : 'bg-white border border-slate-200 text-[#475569] hover:bg-slate-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'payments' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                  <th className="px-4 py-3 text-start">Date</th>
                  <th className="px-4 py-3 text-start">Facture</th>
                  <th className="px-4 py-3 text-start">Client</th>
                  <th className="px-4 py-3 text-start">Mode</th>
                  <th className="px-4 py-3 text-start">Référence</th>
                  <th className="px-4 py-3 text-end">Montant encaissé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 tabular-nums">{p.date}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#172554]">
                      {p.invoiceNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">{p.customerName}</td>
                    <td className="px-4 py-3">
                      <Badge variant="primary">{methodLabel(p.method)}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-[#64748B]">{p.reference}</td>
                    <td className="px-4 py-3 text-end font-semibold tabular-nums text-[#16A34A]">
                      {formatTND(p.amountTnd, language)}
                    </td>
                  </tr>
                ))}
                {myPayments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#64748B]">
                      Aucun paiement enregistré.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                  <th className="px-4 py-3 text-start">Facture</th>
                  <th className="px-4 py-3 text-start">Client</th>
                  <th className="px-4 py-3 text-start">Échéance</th>
                  <th className="px-4 py-3 text-end">Total TTC</th>
                  <th className="px-4 py-3 text-end">Payé</th>
                  <th className="px-4 py-3 text-end">Reste dû</th>
                  <th className="px-4 py-3 text-end">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myInvoices
                  .filter((i) =>
                    tab === 'paid'
                      ? i.status === 'paid'
                      : tab === 'overdue'
                      ? i.status === 'overdue'
                      : i.remainingBalance > 0.001
                  )
                  .map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#172554]">{inv.number}</td>
                      <td className="px-4 py-3 font-medium">{inv.customerName}</td>
                      <td className="px-4 py-3 tabular-nums">{inv.dueDate}</td>
                      <td className="px-4 py-3 text-end tabular-nums">
                        {formatTND(inv.totalTtc, language)}
                      </td>
                      <td className="px-4 py-3 text-end text-[#16A34A] tabular-nums">
                        {formatTND(inv.amountPaid, language)}
                      </td>
                      <td className="px-4 py-3 text-end font-semibold text-[#D97706] tabular-nums">
                        {formatTND(inv.remainingBalance, language)}
                      </td>
                      <td className="px-4 py-3 text-end">
                        {inv.remainingBalance > 0.001 && (
                          <button
                            onClick={() => openModal(inv.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            <CreditCard className="h-3 w-3" /> Encaisser
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Enregistrer un paiement">
        <form onSubmit={handleRecord} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Facture</label>
            <select
              value={selectedInvId}
              onChange={(e) => {
                setSelectedInvId(e.target.value);
                const inv = myInvoices.find((i) => i.id === e.target.value);
                if (inv) setAmount(String(inv.remainingBalance));
              }}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            >
              {payableInvoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.number} — {i.customerName} (Reste : {i.remainingBalance.toFixed(3)} TND)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Montant (TND)</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Mode</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                <option value="virement">Virement bancaire</option>
                <option value="cheque">Chèque</option>
                <option value="especes">Espèces</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Référence</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Commentaire..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#16A34A] px-4 py-2 font-semibold text-white"
            >
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Eye, Plus } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import {
  InvoiceA4PreviewModal,
  type PrintableDocumentData,
} from '../../../components/invoicing/InvoiceA4PreviewModal';
import { formatTND } from '../../../utils/formatters';
import type { CreditNote } from '../../../types';

export const CreditNotesPage: React.FC = () => {
  const {
    language,
    currentUser,
    clientCompanies,
    creditNotes,
    salesInvoices,
    getClientInvoicingSettings,
    createCreditNote,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const settings = getClientInvoicingSettings(clientId);

  const myCredits = useMemo(
    () => creditNotes.filter((c) => c.clientId === clientId),
    [creditNotes, clientId]
  );
  const myInvoices = useMemo(
    () => salesInvoices.filter((i) => i.clientId === clientId && i.status !== 'draft'),
    [salesInvoices, clientId]
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<CreditNote | null>(null);
  const [linkedInvoiceId, setLinkedInvoiceId] = useState(myInvoices[0]?.id || '');
  const [reason, setReason] = useState('Retour marchandise / remise commerciale');
  const [amountHt, setAmountHt] = useState('150');
  const [tvaRate, setTvaRate] = useState(settings.defaultVatRate);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedInvoiceId) return;
    createCreditNote({
      clientId,
      linkedInvoiceId,
      issueDate: new Date().toISOString().slice(0, 10),
      reason,
      items: [
        {
          id: `cli-${Date.now()}`,
          name: 'Avoir commercial / annulation partielle',
          description: reason,
          qty: 1,
          unitPriceHt: Number(amountHt) || 0,
          discountPct: 0,
          tvaRate,
        },
      ],
      timbreFiscal: 0,
    });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Avoirs clients (Notes de crédit)
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Émettez des avoirs rattachés à vos factures d’origine avec traçabilité complète.
          </p>
        </div>
        <button
          disabled={myInvoices.length === 0}
          onClick={() => {
            setLinkedInvoiceId(myInvoices[0]?.id || '');
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-45"
        >
          <Plus className="h-4 w-4" />
          <span>Nouvel avoir</span>
        </button>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                <th className="px-4 py-3 text-start">N° Avoir</th>
                <th className="px-4 py-3 text-start">Facture liée</th>
                <th className="px-4 py-3 text-start">Client</th>
                <th className="px-4 py-3 text-start">Motif</th>
                <th className="px-4 py-3 text-end">Total TTC</th>
                <th className="px-4 py-3 text-start">Statut</th>
                <th className="px-4 py-3 text-end">Aperçu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myCredits.map((cn) => (
                <tr key={cn.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-[#7C3AED]">{cn.number}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#172554]">
                    {cn.linkedInvoiceNumber}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">{cn.customerName}</td>
                  <td className="px-4 py-3 text-[#64748B]">{cn.reason}</td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums text-[#DC2626]">
                    -{formatTND(cn.totalTtc, language)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={cn.status === 'applied' ? 'success' : 'violet'}>
                      {cn.status === 'applied' ? 'Appliqué' : 'Émis'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <button
                      onClick={() => setPreviewTarget(cn)}
                      className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {myCredits.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                    Aucun avoir enregistré.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Créer un avoir sur facture">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Facture d’origine</label>
            <select
              value={linkedInvoiceId}
              onChange={(e) => setLinkedInvoiceId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            >
              {myInvoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.number} — {i.customerName} ({i.totalTtc.toFixed(3)} TND)
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Montant HT (TND)</label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                value={amountHt}
                onChange={(e) => setAmountHt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Taux TVA (%)</label>
              <select
                value={tvaRate}
                onChange={(e) => setTvaRate(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                {settings.availableVatRates.map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Motif de l'avoir</label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white"
            >
              Émettre l'avoir
            </button>
          </div>
        </form>
      </Modal>

      <InvoiceA4PreviewModal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        company={company}
        settings={settings}
        doc={
          previewTarget
            ? ({
                docTypeLabel: "Facture d'Avoir",
                number: previewTarget.number,
                statusLabel: previewTarget.status,
                issueDate: previewTarget.issueDate,
                reference: `Facture ${previewTarget.linkedInvoiceNumber}`,
                customerName: previewTarget.customerName,
                customerAddress: '',
                customerMatriculeFiscal: previewTarget.customerMatriculeFiscal,
                items: previewTarget.items,
                timbreFiscal: previewTarget.timbreFiscal,
                notes: previewTarget.reason,
              } satisfies PrintableDocumentData)
            : null
        }
      />
    </div>
  );
};

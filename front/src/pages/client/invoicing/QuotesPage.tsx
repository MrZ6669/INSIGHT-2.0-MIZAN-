import React, { useMemo, useState } from 'react';
import { Eye, FileCheck2, Plus, Receipt, Truck } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import {
  InvoiceA4PreviewModal,
  type PrintableDocumentData,
} from '../../../components/invoicing/InvoiceA4PreviewModal';
import { formatTND } from '../../../utils/formatters';
import type { SalesQuote } from '../../../types';

export const QuotesPage: React.FC = () => {
  const {
    language,
    currentUser,
    clientCompanies,
    salesQuotes,
    commercialCustomers,
    catalogProducts,
    getClientInvoicingSettings,
    createSalesQuote,
    convertQuoteToDeliveryNote,
    convertQuoteToInvoice,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const settings = getClientInvoicingSettings(clientId);

  const myQuotes = useMemo(
    () => salesQuotes.filter((q) => q.clientId === clientId),
    [salesQuotes, clientId]
  );
  const myCustomers = useMemo(
    () => commercialCustomers.filter((c) => c.clientId === clientId),
    [commercialCustomers, clientId]
  );
  const myProducts = useMemo(
    () => catalogProducts.filter((p) => p.clientId === clientId),
    [catalogProducts, clientId]
  );

  const [createOpen, setCreateOpen] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<SalesQuote | null>(null);

  const [custId, setCustId] = useState(myCustomers[0]?.id || '');
  const [prodId, setProdId] = useState(myProducts[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [customName, setCustomName] = useState('Prestation / Équipement');
  const [customPrice, setCustomPrice] = useState(500);
  const [validUntil, setValidUntil] = useState('2026-12-31');
  const [notes, setNotes] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = myCustomers.find((c) => c.id === custId);
    const prod = myProducts.find((p) => p.id === prodId);
    createSalesQuote({
      clientId,
      issueDate: new Date().toISOString().slice(0, 10),
      validUntil,
      customerId: cust?.id || 'custom',
      customerName: cust?.name || 'Client commercial',
      customerAddress: cust ? `${cust.address}, ${cust.city}` : 'Tunis',
      customerMatriculeFiscal: cust?.matriculeFiscal || '',
      items: [
        {
          id: `qli-${Date.now()}`,
          productId: prod?.id,
          name: prod?.name || customName,
          description: prod?.description || '',
          qty: Number(qty) || 1,
          unitPriceHt: prod ? prod.unitPriceHt : Number(customPrice) || 0,
          discountPct: 0,
          tvaRate: prod?.tvaRate ?? settings.defaultVatRate,
        },
      ],
      timbreFiscal: settings.defaultTimbreFiscal,
      notes,
    });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Devis commerciaux
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Élaborez vos devis clients et convertissez-les en un clic en Bon de livraison ou Facture de vente.
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          <Plus className="h-4 w-4" />
          <span>Nouveau devis</span>
        </button>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                <th className="px-4 py-3 text-start">N° Devis</th>
                <th className="px-4 py-3 text-start">Client</th>
                <th className="px-4 py-3 text-start">Date / Validité</th>
                <th className="px-4 py-3 text-end">Total TTC</th>
                <th className="px-4 py-3 text-start">Statut</th>
                <th className="px-4 py-3 text-end">Conversions & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myQuotes.map((qt) => (
                <tr key={qt.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172554]">{qt.number}</td>
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">{qt.customerName}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {qt.issueDate} → {qt.validUntil}
                  </td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums">
                    {formatTND(qt.totalTtc, language)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        qt.status === 'converted'
                          ? 'success'
                          : qt.status === 'accepted'
                          ? 'primary'
                          : 'warning'
                      }
                    >
                      {qt.status === 'converted'
                        ? 'Converti'
                        : qt.status === 'accepted'
                        ? 'Accepté'
                        : 'Envoyé'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => setPreviewTarget(qt)}
                        title="Aperçu A4"
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {!qt.convertedToDeliveryNoteId && !qt.convertedToInvoiceId && (
                        <>
                          <button
                            onClick={() => convertQuoteToDeliveryNote(qt.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#172554] hover:bg-slate-50"
                          >
                            <Truck className="h-3 w-3 text-[#3B82F6]" /> → BL
                          </button>
                          <button
                            onClick={() => convertQuoteToInvoice(qt.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#172554] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E3A8A]"
                          >
                            <Receipt className="h-3 w-3" /> → Facture
                          </button>
                        </>
                      )}
                      {(qt.convertedToInvoiceId || qt.convertedToDeliveryNoteId) && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16A34A]">
                          <FileCheck2 className="h-3.5 w-3.5" /> Lié
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {myQuotes.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#64748B]">
                    Aucun devis créé pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nouveau devis commercial">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Client</label>
            <select
              value={custId}
              onChange={(e) => setCustId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            >
              {myCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
              {myCustomers.length === 0 && <option value="">Client divers</option>}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Produit / Service</label>
              <select
                value={prodId}
                onChange={(e) => setProdId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                <option value="">-- Article libre --</option>
                {myProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.unitPriceHt.toFixed(3)} HT)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Quantité</label>
              <input
                type="number"
                min="1"
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
          </div>
          {!prodId && (
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Désignation"
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
              <input
                type="number"
                step="0.001"
                value={customPrice}
                onChange={(e) => setCustomPrice(Number(e.target.value))}
                placeholder="Prix HT"
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
          )}
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Valide jusqu'au</label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Conditions du devis..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
          />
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
              Créer le devis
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
                docTypeLabel: 'Devis Commercial',
                number: previewTarget.number,
                statusLabel: previewTarget.status,
                issueDate: previewTarget.issueDate,
                secondaryDateLabel: 'Valide jusqu’au',
                secondaryDate: previewTarget.validUntil,
                customerName: previewTarget.customerName,
                customerAddress: previewTarget.customerAddress,
                customerMatriculeFiscal: previewTarget.customerMatriculeFiscal,
                items: previewTarget.items,
                timbreFiscal: previewTarget.timbreFiscal,
                notes: previewTarget.notes,
              } satisfies PrintableDocumentData)
            : null
        }
      />
    </div>
  );
};

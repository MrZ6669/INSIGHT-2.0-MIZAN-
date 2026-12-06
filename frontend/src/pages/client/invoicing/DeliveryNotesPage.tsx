import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, Plus, Receipt } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import {
  InvoiceA4PreviewModal,
  type PrintableDocumentData,
} from '../../../components/invoicing/InvoiceA4PreviewModal';
import { formatTND } from '../../../utils/formatters';
import type { DeliveryNote } from '../../../types';

export const DeliveryNotesPage: React.FC = () => {
  const {
    language,
    currentUser,
    clientCompanies,
    deliveryNotes,
    commercialCustomers,
    catalogProducts,
    getClientInvoicingSettings,
    createDeliveryNote,
    convertDeliveryNoteToInvoice,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const settings = getClientInvoicingSettings(clientId);

  const myNotes = useMemo(
    () => deliveryNotes.filter((d) => d.clientId === clientId),
    [deliveryNotes, clientId]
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
  const [previewTarget, setPreviewTarget] = useState<DeliveryNote | null>(null);
  const [custId, setCustId] = useState(myCustomers[0]?.id || '');
  const [prodId, setProdId] = useState(myProducts[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = myCustomers.find((c) => c.id === custId);
    const prod = myProducts.find((p) => p.id === prodId);
    createDeliveryNote({
      clientId,
      issueDate: new Date().toISOString().slice(0, 10),
      deliveryAddress: deliveryAddress.trim() || (cust ? `${cust.address}, ${cust.city}` : 'Tunis'),
      customerId: cust?.id || 'custom',
      customerName: cust?.name || 'Client',
      customerMatriculeFiscal: cust?.matriculeFiscal || '',
      items: [
        {
          id: `dli-${Date.now()}`,
          productId: prod?.id,
          name: prod?.name || 'Marchandise livrée',
          description: prod?.description || '',
          qty: Number(qty) || 1,
          unitPriceHt: prod?.unitPriceHt ?? 300,
          discountPct: 0,
          tvaRate: prod?.tvaRate ?? settings.defaultVatRate,
        },
      ],
      notes,
    });
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Bons de livraison
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Suivez vos expéditions et transformez chaque bon de livraison en facture de vente synchronisée.
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          <Plus className="h-4 w-4" />
          <span>Nouveau bon de livraison</span>
        </button>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                <th className="px-4 py-3 text-start">N° BL</th>
                <th className="px-4 py-3 text-start">Client</th>
                <th className="px-4 py-3 text-start">Date</th>
                <th className="px-4 py-3 text-start">Adresse livraison</th>
                <th className="px-4 py-3 text-end">Montant TTC</th>
                <th className="px-4 py-3 text-start">Statut</th>
                <th className="px-4 py-3 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myNotes.map((bl) => (
                <tr key={bl.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172554]">{bl.number}</td>
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">{bl.customerName}</td>
                  <td className="px-4 py-3 tabular-nums">{bl.issueDate}</td>
                  <td className="px-4 py-3 text-[#64748B] truncate max-w-xs">{bl.deliveryAddress}</td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums">
                    {formatTND(bl.totalTtc, language)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={bl.status === 'invoiced' ? 'success' : 'primary'}>
                      {bl.status === 'invoiced' ? 'Facturé' : 'Livré'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => setPreviewTarget(bl)}
                        className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {!bl.convertedToInvoiceId ? (
                        <button
                          onClick={() => convertDeliveryNoteToInvoice(bl.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#172554] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E3A8A]"
                        >
                          <Receipt className="h-3 w-3" /> Facturer
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#16A34A]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Facturé
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {myNotes.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                    Aucun bon de livraison enregistré.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nouveau bon de livraison">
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
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Produit</label>
              <select
                value={prodId}
                onChange={(e) => setProdId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                {myProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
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
          <input
            type="text"
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Adresse de livraison"
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
          />
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Remarques transport / réception..."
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
              Créer le BL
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
                docTypeLabel: 'Bon de livraison',
                number: previewTarget.number,
                statusLabel: previewTarget.status,
                issueDate: previewTarget.issueDate,
                customerName: previewTarget.customerName,
                customerAddress: previewTarget.deliveryAddress,
                customerMatriculeFiscal: previewTarget.customerMatriculeFiscal,
                items: previewTarget.items,
                timbreFiscal: 0,
                notes: previewTarget.notes,
              } satisfies PrintableDocumentData)
            : null
        }
      />
    </div>
  );
};

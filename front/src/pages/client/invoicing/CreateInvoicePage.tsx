import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import {
  InvoiceA4PreviewModal,
  type PrintableDocumentData,
} from '../../../components/invoicing/InvoiceA4PreviewModal';
import {
  computeDocumentTotals,
  computeLineNetHt,
  formatInvoiceSeq,
  roundTnd,
} from '../../../utils/invoicing';
import { formatTND } from '../../../utils/formatters';
import type { InvoiceLineItem, InvoiceStatus } from '../../../types';

export const CreateInvoicePage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const {
    language,
    currentUser,
    clientCompanies,
    commercialCustomers,
    catalogProducts,
    salesInvoices,
    getClientInvoicingSettings,
    createSalesInvoice,
    updateSalesInvoice,
    addToast,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const settings = getClientInvoicingSettings(clientId);

  const existing = useMemo(
    () => (id ? salesInvoices.find((i) => i.id === id && i.clientId === clientId) : undefined),
    [id, salesInvoices, clientId]
  );

  const myCustomers = useMemo(
    () => commercialCustomers.filter((c) => c.clientId === clientId),
    [commercialCustomers, clientId]
  );
  const myProducts = useMemo(
    () => catalogProducts.filter((p) => p.clientId === clientId && p.active),
    [catalogProducts, clientId]
  );

  const [number, setNumber] = useState(
    existing?.number || formatInvoiceSeq(settings.invoicePrefix, settings.nextInvoiceSeq, 2026)
  );
  const [issueDate, setIssueDate] = useState(
    () => existing?.issueDate || new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState(
    () => existing?.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [paymentTerms, setPaymentTerms] = useState(
    existing?.paymentTerms || settings.defaultPaymentTerms
  );
  const [reference, setReference] = useState(existing?.reference || '');
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    existing?.customerId || myCustomers[0]?.id || ''
  );
  const [customerName, setCustomerName] = useState(
    existing?.customerName || myCustomers[0]?.name || ''
  );
  const [customerAddress, setCustomerAddress] = useState(
    existing?.customerAddress || myCustomers[0]?.address || ''
  );
  const [customerMatriculeFiscal, setCustomerMatriculeFiscal] = useState(
    existing?.customerMatriculeFiscal || myCustomers[0]?.matriculeFiscal || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    existing?.customerPhone || myCustomers[0]?.phone || ''
  );
  const [customerEmail, setCustomerEmail] = useState(
    existing?.customerEmail || myCustomers[0]?.email || ''
  );

  const [items, setItems] = useState<InvoiceLineItem[]>(
    () =>
      existing?.items || [
        {
          id: `li-${Date.now()}`,
          productId: myProducts[0]?.id,
          name: myProducts[0]?.name || 'Prestation / Article',
          description: myProducts[0]?.description || '',
          qty: 1,
          unitPriceHt: myProducts[0]?.unitPriceHt ?? 500,
          discountPct: 0,
          tvaRate: myProducts[0]?.tvaRate ?? settings.defaultVatRate,
        },
      ]
  );
  const [timbreFiscal, setTimbreFiscal] = useState<number>(
    existing?.timbreFiscal ?? settings.defaultTimbreFiscal
  );
  const [amountPaid, setAmountPaid] = useState<number>(existing?.amountPaid ?? 0);
  const [notes, setNotes] = useState(existing?.notes || '');
  const [previewOpen, setPreviewOpen] = useState(false);

  const totals = useMemo(() => computeDocumentTotals(items, timbreFiscal), [items, timbreFiscal]);
  const remaining = roundTnd(Math.max(0, totals.totalTtc - amountPaid));

  const handleSelectCustomer = (custId: string) => {
    setSelectedCustomerId(custId);
    const c = myCustomers.find((x) => x.id === custId);
    if (c) {
      setCustomerName(c.name);
      setCustomerAddress(`${c.address}, ${c.city}`);
      setCustomerMatriculeFiscal(c.matriculeFiscal);
      setCustomerPhone(c.phone);
      setCustomerEmail(c.email);
    }
  };

  const addLine = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `li-${Date.now()}-${prev.length}`,
        name: '',
        description: '',
        qty: 1,
        unitPriceHt: 0,
        discountPct: 0,
        tvaRate: settings.defaultVatRate,
      },
    ]);
  };

  const applyProductToLine = (lineId: string, productId: string) => {
    const prod = myProducts.find((p) => p.id === productId);
    if (!prod) return;
    setItems((prev) =>
      prev.map((l) =>
        l.id === lineId
          ? {
              ...l,
              productId: prod.id,
              name: prod.name,
              description: prod.description,
              unitPriceHt: prod.unitPriceHt,
              tvaRate: prod.tvaRate,
            }
          : l
      )
    );
  };

  const handleSubmit = (targetStatus: InvoiceStatus) => {
    if (!customerName.trim()) {
      addToast({ type: 'error', title: 'Client commercial requis' });
      return;
    }
    if (items.length === 0 || items.every((i) => !i.name.trim())) {
      addToast({ type: 'error', title: 'Ajoutez au moins une ligne de facturation' });
      return;
    }

    if (existing) {
      updateSalesInvoice(existing.id, {
        number,
        issueDate,
        dueDate,
        paymentTerms,
        reference,
        customerId: selectedCustomerId,
        customerName: customerName.trim(),
        customerAddress: customerAddress.trim(),
        customerMatriculeFiscal: customerMatriculeFiscal.trim(),
        customerPhone,
        customerEmail,
        items,
        timbreFiscal,
        amountPaid,
        status: targetStatus,
        notes,
      });
    } else {
      createSalesInvoice({
        clientId,
        number,
        status: targetStatus,
        issueDate,
        dueDate,
        paymentTerms,
        reference,
        customerId: selectedCustomerId || 'custom',
        customerName: customerName.trim(),
        customerAddress: customerAddress.trim(),
        customerMatriculeFiscal: customerMatriculeFiscal.trim(),
        customerPhone,
        customerEmail,
        items,
        timbreFiscal,
        amountPaid,
        notes,
      });
    }
    navigate('/client/invoicing/invoices');
  };

  const previewDoc: PrintableDocumentData = {
    docTypeLabel: 'Facture de vente',
    number,
    statusLabel: existing?.status || 'Aperçu',
    issueDate,
    secondaryDateLabel: 'Échéance',
    secondaryDate: dueDate,
    reference,
    paymentTerms,
    customerName: customerName || 'Client',
    customerAddress,
    customerMatriculeFiscal,
    customerPhone,
    customerEmail,
    items,
    timbreFiscal,
    amountPaid,
    remainingBalance: remaining,
    notes,
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <button
            onClick={() => navigate('/client/invoicing/invoices')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B82F6] hover:underline mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>Retour aux factures</span>
          </button>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {existing ? `Modifier la facture ${existing.number}` : 'Nouvelle facture de vente'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <Eye className="h-4 w-4 text-[#3B82F6]" />
            <span>Aperçu A4</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit('draft')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-[#475569] hover:bg-slate-50"
          >
            <Save className="h-4 w-4" />
            <span>Enregistrer brouillon</span>
          </button>
          <button
            type="button"
            onClick={() => handleSubmit('sent')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A] shadow-sm"
          >
            <Send className="h-4 w-4" />
            <span>Émettre & classer GED</span>
          </button>
        </div>
      </div>

      {/* Company + Customer + Meta */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <Card className="lg:col-span-4 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Émetteur (Votre entreprise)
          </p>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#172554] text-sm font-bold text-white">
              {settings.logoText || (company?.name || 'CF').slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">{company?.name || currentUser?.companyName}</p>
              <p className="font-mono text-[11px] text-[#172554]">MF : {company?.matriculeFiscal}</p>
            </div>
          </div>
          <p className="text-[#64748B]">RNE : {company?.rneNumber} · {company?.city}</p>
          <p className="text-[#64748B]">{company?.phone} · {company?.email}</p>
        </Card>

        <Card className="lg:col-span-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Client commercial
            </p>
            <button
              type="button"
              onClick={() => navigate('/client/invoicing/customers')}
              className="text-[11px] font-semibold text-[#3B82F6] hover:underline"
            >
              Gérer clients
            </button>
          </div>
          <select
            value={selectedCustomerId}
            onChange={(e) => handleSelectCustomer(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-semibold text-[#0F172A]"
          >
            <option value="">-- Saisie libre ou sélectionner --</option>
            {myCustomers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Raison sociale du client *"
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={customerMatriculeFiscal}
              onChange={(e) => setCustomerMatriculeFiscal(e.target.value)}
              placeholder="Matricule Fiscal"
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 font-mono"
            />
            <input
              type="text"
              value={customerAddress}
              onChange={(e) => setCustomerAddress(e.target.value)}
              placeholder="Adresse"
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5"
            />
          </div>
        </Card>

        <Card className="lg:col-span-4 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
            Informations facture
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-0.5">Numéro</label>
              <input
                type="text"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-mono font-semibold text-[#172554]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-0.5">Référence</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Ex: BC-2026-44"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-0.5">Date</label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-0.5">Échéance</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5"
              />
            </div>
          </div>
          <input
            type="text"
            value={paymentTerms}
            onChange={(e) => setPaymentTerms(e.target.value)}
            placeholder="Conditions de paiement"
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5"
          />
        </Card>
      </div>

      {/* Line Items Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-[#0F172A]">Lignes de facturation</h2>
          <button
            type="button"
            onClick={addLine}
            className="inline-flex items-center gap-1 rounded-xl bg-[#172554]/10 px-3 py-1.5 text-xs font-semibold text-[#172554] hover:bg-[#172554]/15"
          >
            <Plus className="h-3.5 w-3.5" /> Ajouter une ligne
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                <th className="px-3 py-2.5 text-start">Catalogue / Article</th>
                <th className="px-3 py-2.5 text-start">Description</th>
                <th className="px-2 py-2.5 text-end">Qté</th>
                <th className="px-2 py-2.5 text-end">P.U HT</th>
                <th className="px-2 py-2.5 text-end">Remise %</th>
                <th className="px-2 py-2.5 text-end">TVA %</th>
                <th className="px-3 py-2.5 text-end">Total HT</th>
                <th className="px-2 py-2.5 text-end"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((line) => (
                <tr key={line.id}>
                  <td className="px-3 py-2 min-w-[200px]">
                    <select
                      value={line.productId || ''}
                      onChange={(e) => applyProductToLine(line.id, e.target.value)}
                      className="mb-1 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[11px]"
                    >
                      <option value="">-- Article libre --</option>
                      {myProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.unitPriceHt.toFixed(3)} TND)
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={line.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((l) => (l.id === line.id ? { ...l, name: e.target.value } : l))
                        )
                      }
                      placeholder="Nom article / service"
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 font-medium"
                    />
                  </td>
                  <td className="px-3 py-2 min-w-[160px]">
                    <input
                      type="text"
                      value={line.description}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, description: e.target.value } : l
                          )
                        )
                      }
                      placeholder="Détails..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1"
                    />
                  </td>
                  <td className="px-2 py-2 w-20">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={line.qty}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, qty: Number(e.target.value) } : l
                          )
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 text-end tabular-nums"
                    />
                  </td>
                  <td className="px-2 py-2 w-28">
                    <input
                      type="number"
                      min="0"
                      step="0.001"
                      value={line.unitPriceHt}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, unitPriceHt: Number(e.target.value) } : l
                          )
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 text-end tabular-nums"
                    />
                  </td>
                  <td className="px-2 py-2 w-20">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={line.discountPct}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, discountPct: Number(e.target.value) } : l
                          )
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 px-2 py-1 text-end tabular-nums"
                    />
                  </td>
                  <td className="px-2 py-2 w-24">
                    <select
                      value={line.tvaRate}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((l) =>
                            l.id === line.id ? { ...l, tvaRate: Number(e.target.value) } : l
                          )
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-end tabular-nums"
                    >
                      {settings.availableVatRates.map((r) => (
                        <option key={r} value={r}>
                          {r}%
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2 text-end font-semibold tabular-nums whitespace-nowrap">
                    {computeLineNetHt(line).toFixed(3)} TND
                  </td>
                  <td className="px-2 py-2 text-end">
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((l) => l.id !== line.id))}
                      className="rounded-lg p-1.5 text-[#DC2626] hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Summary & Payment Calculation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
        <Card className="lg:col-span-6 space-y-3">
          <label className="block font-semibold text-[#0F172A]">Notes & Mentions de facture</label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observations commerciales, RIB ou conditions particulières..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
          />
          <p className="text-[11px] text-[#64748B]">
            Les taux de TVA et le timbre fiscal sont entièrement configurables dans les Paramètres de facturation.
          </p>
        </Card>

        <Card className="lg:col-span-6 space-y-2.5">
          <div className="flex justify-between text-[#475569]">
            <span>Total HT</span>
            <span className="font-semibold tabular-nums">{formatTND(totals.totalHt, language)}</span>
          </div>
          <div className="flex justify-between text-[#475569]">
            <span>Total TVA</span>
            <span className="font-semibold tabular-nums">{formatTND(totals.totalTva, language)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[#475569]">
            <span>Timbre fiscal configurable (TND)</span>
            <input
              type="number"
              step="0.100"
              min="0"
              value={timbreFiscal}
              onChange={(e) => setTimbreFiscal(Number(e.target.value))}
              className="w-28 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-end font-semibold tabular-nums"
            />
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#172554]">
            <span>Total TTC</span>
            <span className="tabular-nums">{formatTND(totals.totalTtc, language)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[#16A34A]">
            <span>Acompte / Montant payé (TND)</span>
            <input
              type="number"
              step="0.001"
              min="0"
              max={totals.totalTtc}
              value={amountPaid}
              onChange={(e) => setAmountPaid(Number(e.target.value))}
              className="w-28 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-end font-semibold tabular-nums"
            />
          </div>
          <div className="flex justify-between font-semibold text-[#0F172A]">
            <span>Solde restant à payer</span>
            <span className="tabular-nums">{formatTND(remaining, language)}</span>
          </div>
        </Card>
      </div>

      <InvoiceA4PreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        company={company}
        settings={settings}
        doc={previewDoc}
      />
    </div>
  );
};

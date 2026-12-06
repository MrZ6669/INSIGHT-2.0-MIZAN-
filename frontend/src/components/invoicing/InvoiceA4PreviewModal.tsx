import React from 'react';
import { Download, Printer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../ui/Modal';
import { computeDocumentTotals, computeLineNetHt, computeLineTtc } from '../../utils/invoicing';
import { downloadTextFile, formatTND } from '../../utils/formatters';
import type { ClientCompany, ClientInvoicingSettings, InvoiceLineItem } from '../../types';

export interface PrintableDocumentData {
  docTypeLabel: string;
  number: string;
  statusLabel: string;
  issueDate: string;
  secondaryDateLabel?: string;
  secondaryDate?: string;
  reference?: string;
  paymentTerms?: string;
  customerName: string;
  customerAddress: string;
  customerMatriculeFiscal: string;
  customerPhone?: string;
  customerEmail?: string;
  items: InvoiceLineItem[];
  timbreFiscal: number;
  amountPaid?: number;
  remainingBalance?: number;
  notes?: string;
}

interface InvoiceA4PreviewModalProps {
  open: boolean;
  onClose: () => void;
  company?: ClientCompany;
  settings: ClientInvoicingSettings;
  doc: PrintableDocumentData | null;
}

export const InvoiceA4PreviewModal: React.FC<InvoiceA4PreviewModalProps> = ({
  open,
  onClose,
  company,
  settings,
  doc,
}) => {
  const { language } = useApp();
  if (!doc) return null;

  const totals = computeDocumentTotals(doc.items, doc.timbreFiscal);

  const handleDownloadSummary = () => {
    const lines = [
      `${doc.docTypeLabel} ${doc.number}`,
      `Émetteur : ${company?.name || 'Entreprise'} (MF: ${company?.matriculeFiscal || ''})`,
      `Client : ${doc.customerName} (MF: ${doc.customerMatriculeFiscal})`,
      `Date : ${doc.issueDate}`,
      `-----------------------------------------`,
      ...doc.items.map(
        (i) =>
          `- ${i.name} × ${i.qty} @ ${i.unitPriceHt.toFixed(3)} HT (TVA ${i.tvaRate}%) = ${computeLineTtc(i).toFixed(3)} TND TTC`
      ),
      `-----------------------------------------`,
      `Total HT : ${totals.totalHt.toFixed(3)} TND`,
      `Total TVA : ${totals.totalTva.toFixed(3)} TND`,
      `Timbre fiscal : ${totals.timbreFiscal.toFixed(3)} TND`,
      `Total TTC : ${totals.totalTtc.toFixed(3)} TND`,
      doc.amountPaid !== undefined ? `Payé : ${doc.amountPaid.toFixed(3)} TND` : '',
      doc.remainingBalance !== undefined ? `Reste à payer : ${doc.remainingBalance.toFixed(3)} TND` : '',
    ]
      .filter(Boolean)
      .join('\n');
    downloadTextFile(`${doc.number}.txt`, lines);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${doc.docTypeLabel} — ${doc.number}`}
      subtitle="Aperçu format A4 prêt pour impression ou archivage comptable"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={handleDownloadSummary}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-[#3B82F6]" />
            <span>Télécharger fiche</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimer / PDF (A4)</span>
          </button>
        </div>

        {/* A4 Sheet */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-xs text-[#0F172A] space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#172554] text-base font-bold text-white">
                {settings.logoText ||
                  (company?.name || 'CF')
                    .split(' ')
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
              </div>
              <div className="space-y-0.5">
                <h2 className="text-lg font-bold text-[#172554]">
                  {company?.name || 'Votre Entreprise'}
                </h2>
                <p className="text-[11px] text-[#3B82F6] font-medium">
                  {settings.headerSubtitle}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {company?.address || company?.city || 'Tunis, Tunisie'}
                </p>
                <p className="text-[11px] font-mono text-[#0F172A]">
                  MF : <strong>{company?.matriculeFiscal || '—'}</strong> · RNE :{' '}
                  <strong>{company?.rneNumber || '—'}</strong>
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {company?.phone} · {company?.email}
                </p>
              </div>
            </div>

            <div className="sm:text-end space-y-1">
              <span className="inline-block rounded-lg bg-[#172554]/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#172554]">
                {doc.docTypeLabel}
              </span>
              <p className="text-base font-bold font-mono text-[#0F172A]">{doc.number}</p>
              <p className="text-[11px] text-[#64748B]">
                Date d’émission : <strong className="text-[#0F172A]">{doc.issueDate}</strong>
              </p>
              {doc.secondaryDate && doc.secondaryDateLabel && (
                <p className="text-[11px] text-[#64748B]">
                  {doc.secondaryDateLabel} :{' '}
                  <strong className="text-[#0F172A]">{doc.secondaryDate}</strong>
                </p>
              )}
              {doc.reference && (
                <p className="text-[11px] text-[#64748B]">
                  Référence : <strong className="text-[#0F172A]">{doc.reference}</strong>
                </p>
              )}
              <p className="text-[11px] font-semibold text-[#3B82F6]">Statut : {doc.statusLabel}</p>
            </div>
          </div>

          {/* Customer Block */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Destinataire / Client
              </p>
              <p className="text-sm font-bold text-[#0F172A]">{doc.customerName}</p>
              <p className="text-[11px] text-[#475569] mt-0.5">{doc.customerAddress}</p>
              {(doc.customerPhone || doc.customerEmail) && (
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  {doc.customerPhone} {doc.customerEmail ? `· ${doc.customerEmail}` : ''}
                </p>
              )}
            </div>
            <div className="sm:text-end">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
                Identifiant fiscal client
              </p>
              <p className="font-mono text-xs font-bold text-[#172554]">
                {doc.customerMatriculeFiscal || 'Particulier / Non communiqué'}
              </p>
              {doc.paymentTerms && (
                <p className="text-[11px] text-[#64748B] mt-2">Conditions : {doc.paymentTerms}</p>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-y border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <th className="py-2.5 px-3 text-start">Désignation</th>
                  <th className="py-2.5 px-2 text-end">Qté</th>
                  <th className="py-2.5 px-2 text-end">P.U HT</th>
                  <th className="py-2.5 px-2 text-end">Remise</th>
                  <th className="py-2.5 px-2 text-end">TVA</th>
                  <th className="py-2.5 px-3 text-end">Total HT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doc.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-[#0F172A]">{item.name}</p>
                      {item.description && (
                        <p className="text-[11px] text-[#64748B]">{item.description}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-end tabular-nums">{item.qty}</td>
                    <td className="py-2.5 px-2 text-end tabular-nums">
                      {item.unitPriceHt.toFixed(3)}
                    </td>
                    <td className="py-2.5 px-2 text-end tabular-nums">{item.discountPct}%</td>
                    <td className="py-2.5 px-2 text-end tabular-nums">{item.tvaRate}%</td>
                    <td className="py-2.5 px-3 text-end font-semibold tabular-nums">
                      {computeLineNetHt(item).toFixed(3)} TND
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* VAT Breakdown & Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-6 space-y-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-[11px]">
              <p className="font-semibold text-[#0F172A]">Ventilation TVA & Règlement</p>
              {totals.tvaBreakdown.map((v) => (
                <div key={v.rate} className="flex justify-between text-[#475569]">
                  <span>Base TVA {v.rate}% ({v.baseHt.toFixed(3)} TND)</span>
                  <span className="font-semibold tabular-nums">{v.vatAmount.toFixed(3)} TND</span>
                </div>
              ))}
              {settings.ribBankInfo && (
                <p className="pt-2 border-t border-slate-200 text-[#172554] font-medium">
                  RIB : {settings.ribBankInfo}
                </p>
              )}
            </div>

            <div className="sm:col-span-6 rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
              <div className="flex justify-between text-[#475569]">
                <span>Total Net HT</span>
                <span className="font-semibold tabular-nums">{formatTND(totals.totalHt, language)}</span>
              </div>
              <div className="flex justify-between text-[#475569]">
                <span>Total TVA</span>
                <span className="font-semibold tabular-nums">{formatTND(totals.totalTva, language)}</span>
              </div>
              {totals.timbreFiscal > 0 && (
                <div className="flex justify-between text-[#475569]">
                  <span>Timbre fiscal</span>
                  <span className="font-semibold tabular-nums">
                    {formatTND(totals.timbreFiscal, language)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#172554]">
                <span>Total TTC</span>
                <span className="tabular-nums">{formatTND(totals.totalTtc, language)}</span>
              </div>
              {doc.amountPaid !== undefined && (
                <>
                  <div className="flex justify-between text-[#16A34A]">
                    <span>Montant réglé</span>
                    <span className="font-semibold tabular-nums">
                      {formatTND(doc.amountPaid, language)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#0F172A] font-semibold">
                    <span>Reste à payer</span>
                    <span className="tabular-nums">
                      {formatTND(doc.remainingBalance ?? 0, language)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Notes & Signature */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-4 text-[11px] text-[#64748B]">
            <div>
              {doc.notes && <p className="mb-1 text-[#0F172A]">{doc.notes}</p>}
              <p>{settings.footerNote}</p>
            </div>
            <div className="sm:text-end">
              <div className="inline-block rounded-xl border border-dashed border-slate-300 px-8 py-4 text-center">
                <p className="font-semibold text-[#0F172A]">Cachet & Signature</p>
                <p className="mt-4 text-[10px] text-slate-400">{company?.name}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { exportToCSV, exportToExcelXML, formatTND } from '../../../utils/formatters';

export const SalesJournalPage: React.FC = () => {
  const { language, currentUser, salesInvoices } = useApp();
  const clientId = currentUser?.clientId || 'comp-carthage';

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const rows = useMemo(() => {
    return salesInvoices
      .filter((inv) => {
        if (inv.clientId !== clientId || inv.status === 'draft') return false;
        if (dateFrom && inv.issueDate < dateFrom) return false;
        if (dateTo && inv.issueDate > dateTo) return false;
        return true;
      })
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  }, [salesInvoices, clientId, dateFrom, dateTo]);

  const totalHt = rows.reduce((s, r) => s + r.totalHt, 0);
  const totalTva = rows.reduce((s, r) => s + r.totalTva, 0);
  const totalTimbre = rows.reduce((s, r) => s + r.timbreFiscal, 0);
  const totalTtc = rows.reduce((s, r) => s + r.totalTtc, 0);

  const handleExportCsv = () => {
    exportToCSV(
      'journal_ventes_comptaflow.csv',
      ['Date', 'Numéro', 'Client', 'MF', 'HT (TND)', 'TVA (TND)', 'Timbre (TND)', 'TTC (TND)'],
      rows.map((r) => [
        r.issueDate,
        r.number,
        r.customerName,
        r.customerMatriculeFiscal,
        r.totalHt.toFixed(3),
        r.totalTva.toFixed(3),
        r.timbreFiscal.toFixed(3),
        r.totalTtc.toFixed(3),
      ])
    );
  };

  const handleExportExcel = () => {
    exportToExcelXML(
      'journal_ventes_comptaflow.xls',
      'Journal Ventes',
      ['Date', 'Numéro', 'Client', 'MF', 'HT', 'TVA', 'Timbre', 'TTC'],
      rows.map((r) => [
        r.issueDate,
        r.number,
        r.customerName,
        r.customerMatriculeFiscal,
        r.totalHt,
        r.totalTva,
        r.timbreFiscal,
        r.totalTtc,
      ])
    );
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Journal des ventes
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Registre chronologique des factures émises avec ventilation HT, TVA et Timbre fiscal.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-[#3B82F6]" /> CSV
          </button>
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3.5 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
          >
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </button>
        </div>
      </div>

      <Card padding="sm" className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#475569]">Du :</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#475569]">Au :</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5"
          />
        </div>
        {(dateFrom || dateTo) && (
          <button
            onClick={() => {
              setDateFrom('');
              setDateTo('');
            }}
            className="font-semibold text-[#3B82F6] hover:underline"
          >
            Réinitialiser
          </button>
        )}
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <Card padding="sm">
          <p className="text-[#64748B]">Total HT</p>
          <p className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
            {formatTND(totalHt, language)}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[#64748B]">Total TVA collectée</p>
          <p className="mt-1 text-lg font-bold text-[#3B82F6] tabular-nums">
            {formatTND(totalTva, language)}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[#64748B]">Total Timbre fiscal</p>
          <p className="mt-1 text-lg font-bold text-[#0F172A] tabular-nums">
            {formatTND(totalTimbre, language)}
          </p>
        </Card>
        <Card padding="sm">
          <p className="text-[#64748B]">Total TTC</p>
          <p className="mt-1 text-lg font-bold text-[#172554] tabular-nums">
            {formatTND(totalTtc, language)}
          </p>
        </Card>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                <th className="px-4 py-3 text-start">Date</th>
                <th className="px-4 py-3 text-start">N° Pièce</th>
                <th className="px-4 py-3 text-start">Client</th>
                <th className="px-4 py-3 text-start">Matricule Fiscal</th>
                <th className="px-4 py-3 text-end">Total HT</th>
                <th className="px-4 py-3 text-end">TVA</th>
                <th className="px-4 py-3 text-end">Timbre</th>
                <th className="px-4 py-3 text-end">Total TTC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 tabular-nums">{r.issueDate}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-[#172554]">{r.number}</td>
                  <td className="px-4 py-3 font-medium text-[#0F172A]">{r.customerName}</td>
                  <td className="px-4 py-3 font-mono text-[#64748B]">{r.customerMatriculeFiscal}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatTND(r.totalHt, language)}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatTND(r.totalTva, language)}</td>
                  <td className="px-4 py-3 text-end tabular-nums">{formatTND(r.timbreFiscal, language)}</td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums text-[#172554]">
                    {formatTND(r.totalTtc, language)}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#64748B]">
                    Aucune écriture de vente sur cette période.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

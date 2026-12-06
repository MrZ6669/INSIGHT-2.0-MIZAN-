import React, { useState } from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { downloadOriginal } from '../../utils/formatters';

/** Downloads the document register as .xlsx. The server builds it and decides what each role may see
 *  (accountant: extracted fields; client: own visible documents only). */
export const ExcelExportButton: React.FC<{ clientId?: string }> = ({ clientId }) => {
  const { addToast } = useApp();
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    setBusy(true);
    const q = clientId ? `?client_id=${encodeURIComponent(clientId)}` : '';
    const ok = await downloadOriginal(`/api/workspace/documents.xlsx${q}`, `documents_${clientId || 'tous_clients'}.xlsx`).catch(
      () => false
    );
    setBusy(false);
    addToast(ok ? { type: 'success', title: 'Export Excel téléchargé' } : { type: 'error', title: 'Export Excel impossible' });
  };
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-xl border border-[#16A34A]/30 bg-white px-4 py-2 text-xs font-semibold text-[#15803D] shadow-sm transition-colors hover:bg-emerald-50 disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
      <span>Exporter en Excel</span>
    </button>
  );
};

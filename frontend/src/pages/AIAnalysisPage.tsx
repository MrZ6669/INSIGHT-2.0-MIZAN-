import React, { useRef, useState } from 'react';
import { ClientFolderBar, useClientFolder } from '../components/ui/ClientFolderBar';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, form } from '../api';
import { DocumentPreview } from '../components/ui/DocumentPreview';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { AgentBadge } from '../components/ui/AgentBadge';
import { formatTND } from '../utils/formatters';

export const AIAnalysisPage: React.FC = () => {
  const {
    t,
    language,
    analyzedFiles: all_analyzedFiles,
    addToast,
    refresh,
  } = useApp();
  const folder = useClientFolder();
  const analyzedFiles = folder.filter(all_analyzedFiles);

  const [selectedId, setSelectedId] = useState<string>(analyzedFiles[0]?.id || '');
  const [dragActive, setDragActive] = useState(false);
  const [analyzingStep, setAnalyzingStep] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedFile =
    analyzedFiles.find((f) => f.id === selectedId) || analyzedFiles[0];
  // null = the extractor did not find it in the document: shown as "absent", never as 0,000.
  const money = (v: number | null | undefined) => (v == null ? '' : formatTND(v, language));

  // Real pipeline: files go to the agent (classification, OCR, extraction, checks); results come back
  // through the server snapshot. Nothing is invented here.
  const handleFilesAdded = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAnalyzingStep('Document Agent : envoi des fichiers…');
    api('/requests', { method: 'POST', body: form({ text: 'Documents à analyser', channel: 'form', client_id: folder.clientId || null }, Array.from(fileList)) })
      .then(() => {
        addToast({ type: 'success', title: `${fileList.length} document(s) envoyé(s)`, description: 'Analyse en cours par l’agent.' });
        return refresh();
      })
      .catch((e: Error) => addToast({ type: 'error', title: 'Envoi refusé', description: e.message }))
      .finally(() => setAnalyzingStep(null));
  };

  // Server-side: re-reads the documents the agent could not finish (for the open client folder, or all),
  // then reruns the checks and red flags. Already-read documents are not touched.
  const runAIAnalysis = () => {
    setAnalyzingStep('Document Agent : relecture des documents non terminés…');
    api<{ files: number; documents: number; readable: number }>('/workspace/analysis/run', {
      method: 'POST',
      body: { client_id: folder.clientId || null },
    })
      .then((r) => {
        addToast({
          type: r.documents ? 'success' : 'info',
          title: r.documents ? `${r.documents} document(s) relu(s)` : 'Tout est déjà analysé',
          description: r.documents ? `${r.readable} lisible(s) désormais · ${r.files} dossier(s)` : 'Aucun document en attente ou illisible.',
        });
        return refresh();
      })
      .catch((e: Error) => addToast({ type: 'error', title: 'Analyse impossible', description: e.message }))
      .finally(() => setAnalyzingStep(null));
  };


  const renderFileIcon = (type: string) => {
    if (type === 'PNG' || type === 'JPG') return <ImageIcon className="h-4 w-4 text-[#7C3AED]" />;
    if (type === 'CSV') return <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />;
    return <FileText className="h-4 w-4 text-[#3B82F6]" />;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <ClientFolderBar items={all_analyzedFiles} folder={folder} flag={(f) => (f as { status?: string }).status === 'attention'} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              {t.aiAnalysis.title}
            </h1>
            <AgentBadge agentId="document" lang={language} />
          </div>
          <p className="text-sm text-[#64748B] mt-1">{t.aiAnalysis.subtitle}</p>
        </div>

        <button
          onClick={runAIAnalysis}
          disabled={Boolean(analyzingStep)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#172554] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60 transition-all shadow-sm"
        >
          {analyzingStep ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>{t.aiAnalysis.analyzing}</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              <span>{t.aiAnalysis.runAnalysis}</span>
            </>
          )}
        </button>
      </div>

      {/* Live Analysis Step Banner */}
      {analyzingStep && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#3B82F6]/30 bg-[#3B82F6]/5 px-4 py-3 text-xs font-medium text-[#172554]">
          <Loader2 className="h-4 w-4 animate-spin text-[#3B82F6] shrink-0" />
          <span>{analyzingStep}</span>
        </div>
      )}

      {/* Drag & Drop Upload + File Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFilesAdded(e.dataTransfer.files);
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center transition-all ${
              dragActive
                ? 'border-[#3B82F6] bg-[#3B82F6]/5'
                : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300'
            }`}
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#172554]/10 text-[#172554]">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[#0F172A]">
              {t.aiAnalysis.uploadTitle}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">{t.aiAnalysis.uploadHint}</p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.csv"
              className="hidden"
              onChange={(e) => handleFilesAdded(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-4 py-2 text-xs font-semibold text-[#172554] hover:border-[#3B82F6] shadow-sm transition-colors"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              <span>{t.aiAnalysis.uploadButton}</span>
            </button>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              {t.aiAnalysis.uploadedFiles} ({analyzedFiles.length})
            </h2>
            <span className="text-[11px] text-[#64748B]">
              Sélectionnez une pièce pour inspecter l’extraction
            </span>
          </div>
          <div className="divide-y divide-slate-100 max-h-[210px] overflow-y-auto">
            {analyzedFiles.map((file) => {
              const isSelected = file.id === selectedFile?.id;
              return (
                <button
                  key={file.id}
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-start rounded-xl transition-colors ${
                    isSelected ? 'bg-[#172554]/[0.05] ring-1 ring-[#3B82F6]/30' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200">
                      {renderFileIcon(file.fileType)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0F172A]">
                        {file.fileName}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {file.fileType} · {file.size} · {file.date} · {file.client}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      file.status === 'analyzed'
                        ? 'success'
                        : file.status === 'attention'
                        ? 'warning'
                        : file.status === 'analyzing'
                        ? 'primary'
                        : 'neutral'
                    }
                  >
                    {file.status === 'analyzed'
                      ? 'Analysé'
                      : file.status === 'attention'
                      ? 'Anomalie TVA'
                      : file.status === 'analyzing'
                      ? 'Analyse...'
                      : 'En attente'}
                  </Badge>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Main Split Workspace: Left Document Preview / Right Extracted Info + AI Panel */}
      {selectedFile && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left: Document Preview Panel */}
          <Card className="xl:col-span-6 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  {t.aiAnalysis.documentPreview}
                </h2>
                <p className="text-[11px] text-[#64748B]">{selectedFile.fileName}</p>
              </div>
              <Badge variant={selectedFile.status === 'attention' ? 'warning' : 'primary'}>
                {selectedFile.fileType} · {selectedFile.status === 'attention' ? 'À vérifier' : selectedFile.status === 'analyzed' ? 'Lu par l’agent' : 'En cours'}
              </Badge>
            </div>

            {/* The original file as stored (image, PDF or XML), even when the agent could not read it */}
            <DocumentPreview
              url={(selectedFile as typeof selectedFile & { previewUrl?: string }).previewUrl}
              fileName={selectedFile.fileName}
            />
          </Card>

          {/* Right: Extracted Financial Fields + AI Analysis Panel */}
          <div className="xl:col-span-6 space-y-5">
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  {t.aiAnalysis.extractedInfo}
                </h2>
                {selectedFile.extracted.currency && <Badge variant="neutral">{selectedFile.extracted.currency}</Badge>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: t.aiAnalysis.supplier, value: selectedFile.extracted.supplierName },
                  { label: t.aiAnalysis.taxId, value: selectedFile.extracted.taxId, mono: true },
                  {
                    label: t.aiAnalysis.invoiceNumber,
                    value: selectedFile.extracted.invoiceNumber,
                    mono: true,
                  },
                  { label: t.aiAnalysis.currency, value: selectedFile.extracted.currency },
                  { label: t.aiAnalysis.invoiceDate, value: selectedFile.extracted.invoiceDate },
                  { label: t.aiAnalysis.dueDate, value: selectedFile.extracted.dueDate },
                  {
                    label: t.aiAnalysis.htAmount,
                    value: money(selectedFile.extracted.htAmount),
                    tabular: true,
                  },
                  {
                    label: t.aiAnalysis.vatAmount,
                    value: money(selectedFile.extracted.vatAmount),
                    tabular: true,
                    highlight: selectedFile.analysis.detectedInconsistencies.length > 0,
                  },
                  {
                    label: t.aiAnalysis.timbre,
                    value: money(selectedFile.extracted.timbreFiscal),
                    tabular: true,
                  },
                  {
                    label: t.aiAnalysis.ttcAmount,
                    value: money(selectedFile.extracted.ttcAmount),
                    tabular: true,
                    bold: true,
                  },
                ].map((field, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border px-3.5 py-2.5 ${
                      field.highlight
                        ? 'border-[#DC2626]/30 bg-[#DC2626]/[0.04]'
                        : 'border-slate-200/80 bg-[#F8FAFC]'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-[#64748B]">{field.label}</p>
                    <p
                      className={`mt-0.5 text-xs ${
                        field.bold
                          ? 'font-bold text-[#172554] text-sm'
                          : 'font-semibold text-[#0F172A]'
                      } ${field.mono ? 'font-mono' : ''} ${
                        field.tabular ? 'tabular-nums' : ''
                      } ${field.highlight ? 'text-[#DC2626]' : ''}`}
                    >
                      {field.value || <span className="font-normal italic text-[#94A3B8]">Absent du document</span>}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="border-[#3B82F6]/20">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#7C3AED]" />
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    {t.aiAnalysis.aiPanel}
                  </h2>
                </div>
                <AgentBadge agentId={selectedFile.analysis.agent} lang={language} />
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                  <p className="text-[11px] text-[#64748B]">{t.aiAnalysis.confidenceScore}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-xl font-bold text-[#0F172A] tabular-nums">
                      {selectedFile.analysis.confidenceScore != null
                        ? `${selectedFile.analysis.confidenceScore}%`
                        : '—'}
                    </span>
                    {(selectedFile.analysis.confidenceScore ?? 0) >= 90 && (
                      <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3">
                  <p className="text-[11px] text-[#64748B]">{t.aiAnalysis.validity}</p>
                  <div className="mt-1.5">
                    <Badge
                      variant={
                        selectedFile.analysis.validity === 'valid'
                          ? 'success'
                          : selectedFile.analysis.validity === 'warning'
                          ? 'warning'
                          : 'danger'
                      }
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {selectedFile.analysis.validity === 'valid'
                        ? 'Tous les contrôles réussis'
                        : selectedFile.analysis.validity === 'warning'
                        ? 'Vérification requise'
                        : 'Non conforme'}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F172A] mb-1">
                    {t.aiAnalysis.missingInfo}
                  </p>
                  {selectedFile.analysis.missingInformation.length === 0 && !(selectedFile.analysis.checks?.length) ? (
                    <p className="text-[#64748B]">Document non vérifié (pas de facture lue).</p>
                  ) : selectedFile.analysis.missingInformation.length === 0 ? (
                    <p className="text-[#16A34A] flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Aucune information obligatoire manquante.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-[#B45309]">
                      {selectedFile.analysis.missingInformation.map((m, idx) => (
                        <li key={idx} className="flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <p className="font-semibold text-[#0F172A] mb-1">
                    {t.aiAnalysis.inconsistencies}
                  </p>
                  {!(selectedFile.analysis.checks?.length) ? (
                    <p className="text-[#64748B]">Aucun contrôle n’a pu être fait sur ce document.</p>
                  ) : selectedFile.analysis.detectedInconsistencies.length === 0 ? (
                    <p className="text-[#16A34A] flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Aucune incohérence mathématique ou fiscale détectée.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-[#DC2626] bg-[#DC2626]/5 rounded-xl p-2.5 border border-[#DC2626]/15">
                      {selectedFile.analysis.detectedInconsistencies.map((inc, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {(selectedFile.analysis.checks?.length ?? 0) > 0 && (
                  <div>
                    <p className="font-semibold text-[#0F172A] mb-1">Contrôles effectués sur ce document</p>
                    <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                      {selectedFile.analysis.checks!.map((c) => (
                        <li key={c.rule} className={`flex items-start gap-1.5 ${c.ok ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                          {c.ok ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
                          <span>{c.label}{c.detail ? ` — ${c.detail}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-xl bg-[#172554]/[0.03] border border-[#172554]/10 p-3">
                  <p className="font-semibold text-[#172554] mb-1">
                    {t.aiAnalysis.aiExplanation}
                  </p>
                  <p className="text-[#64748B] leading-relaxed">
                    {selectedFile.analysis.explanation}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

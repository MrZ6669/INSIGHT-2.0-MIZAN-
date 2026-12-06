import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Search,
  UploadCloud,
} from 'lucide-react';
import { DocumentPreview } from '../../components/ui/DocumentPreview';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { formatTND, downloadOriginal } from '../../utils/formatters';
import type { DocumentCategory, DocumentStatus, ManagedDocument } from '../../types';

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  invoices: 'Factures',
  bank_statements: 'Relevés bancaires',
  receipts: 'Reçus',
  tax_documents: 'Documents fiscaux',
  supporting_documents: 'Pièces justificatives',
};

export const ClientMyDocumentsPage: React.FC = () => {
  const { t, language, currentUser, clientCompanies, documents, uploadClientDocument, addToast } =
    useApp();

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DocumentStatus>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [uploadCategory, setUploadCategory] = useState<DocumentCategory>('invoices');
  const [dragActive, setDragActive] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<ManagedDocument | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const companyName = company?.name || currentUser?.companyName || '';

  const myDocuments = useMemo(() => {
    return documents.filter(
      (d) => (d.clientId === clientId || d.client === companyName) && d.clientVisible !== false
    );
  }, [documents, clientId, companyName]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myDocuments.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (dateFilter && d.uploadDate !== dateFilter) return false;
      if (!q) return true;
      return (
        d.fileName.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q)
      );
    });
  }, [myDocuments, categoryFilter, statusFilter, dateFilter, search]);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    Array.from(fileList).forEach((file) => {
      const extRaw = file.name.split('.').pop()?.toUpperCase() || 'PDF';
      if (!['PDF', 'PNG', 'JPG', 'JPEG', 'CSV'].includes(extRaw)) {
        addToast({
          type: 'error',
          title: 'Format non supporté',
          description: `${file.name} — Utilisez PDF, PNG, JPG ou CSV.`,
        });
        return;
      }
      const ext = (extRaw === 'JPEG' ? 'JPG' : extRaw) as 'PDF' | 'PNG' | 'JPG' | 'CSV';
      const kb = Math.max(18, Math.round(file.size / 1024));
      uploadClientDocument({
        fileName: file.name,
        realFile: file,
        fileType: ext,
        fileSize: kb > 1024 ? `${(kb / 1024).toFixed(1)} Mo` : `${kb} Ko`,
        category: uploadCategory,
      });
    });
  };

  const handleDownload = (doc: ManagedDocument) => {
    const content = [
      `MIZAN AI — Espace Client (${companyName})`,
      `Document : ${doc.fileName}`,
      `Catégorie : ${CATEGORY_LABELS[doc.category]}`,
      `Date d'envoi : ${doc.uploadDate}`,
      doc.amountTnd ? `Montant : ${formatTND(doc.amountTnd, language)}` : '',
      `Statut : ${doc.status}`,
    ]
      .filter(Boolean)
      .join('\n');
    void content; void downloadOriginal((doc as { previewUrl?: string }).previewUrl, doc.fileName);
    addToast({ type: 'info', title: 'Téléchargement lancé', description: doc.fileName });
  };

  const renderStatus = (status: DocumentStatus) => {
    if (status === 'analyzed') return <Badge variant="success">Traité</Badge>;
    if (status === 'needs_review') return <Badge variant="warning">À compléter</Badge>;
    if (status === 'processing') return <Badge variant="primary">En traitement</Badge>;
    return <Badge variant="danger">Erreur</Badge>;
  };

  const renderIcon = (type: string) => {
    if (type === 'CSV') return <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />;
    if (type === 'PNG' || type === 'JPG') return <ImageIcon className="h-4 w-4 text-[#7C3AED]" />;
    return <FileText className="h-4 w-4 text-[#3B82F6]" />;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.clientPages.myDocsTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            {t.clientPages.myDocsSubtitle} · <strong>{companyName}</strong>
          </p>
        </div>
      </div>

      {/* Drag & Drop Upload Box */}
      <Card>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`rounded-xl border-2 border-dashed p-5 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors ${
            dragActive
              ? 'border-[#3B82F6] bg-[#3B82F6]/5'
              : 'border-slate-200 bg-[#F8FAFC]'
          }`}
        >
          <div className="flex items-center gap-3.5 text-center sm:text-start">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#172554]/10 text-[#172554]">
              <UploadCloud className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">
                Déposez vos factures, relevés ou justificatifs
              </p>
              <p className="text-xs text-[#64748B]">
                PDF, PNG, JPG, CSV — transmis directement à votre comptable
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as DocumentCategory)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
            >
              {(Object.keys(CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.csv"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Importer</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Filters + Grid/List */}
      <Card padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un document..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentCategory)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">{t.documents.allTypes}</option>
            {(Object.keys(CATEGORY_LABELS) as DocumentCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | DocumentStatus)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">{t.documents.allStatuses}</option>
            <option value="analyzed">Traité</option>
            <option value="processing">En traitement</option>
            <option value="needs_review">À compléter</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A]"
          />
        </div>

        <div className="flex items-center gap-1 self-end lg:self-auto rounded-xl border border-slate-200 bg-[#F8FAFC] p-1">
          <button
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
              viewMode === 'list' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>{t.documents.listView}</span>
          </button>
          <button
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
              viewMode === 'grid' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>{t.documents.gridView}</span>
          </button>
        </div>
      </Card>

      {/* Documents List / Grid */}
      {filtered.length === 0 ? (
        <Card className="py-12 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">Aucun document trouvé</p>
        </Card>
      ) : viewMode === 'list' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3 text-start">Document</th>
                  <th className="px-4 py-3 text-start">Catégorie</th>
                  <th className="px-4 py-3 text-start">Date d’ajout</th>
                  <th className="px-4 py-3 text-start">Statut</th>
                  <th className="px-4 py-3 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0">
                          {renderIcon(doc.fileType)}
                        </div>
                        <div>
                          <p className="font-semibold text-[#0F172A]">{doc.fileName}</p>
                          <p className="text-[11px] text-[#64748B]">{doc.fileSize}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#64748B]">{CATEGORY_LABELS[doc.category]}</td>
                    <td className="px-4 py-3 text-[#64748B] tabular-nums">{doc.uploadDate}</td>
                    <td className="px-4 py-3">{renderStatus(doc.status)}</td>
                    <td className="px-4 py-3 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => setPreviewDoc(doc)}
                          title={t.documents.preview}
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172554]"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDownload(doc)}
                          title={t.documents.download}
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((doc) => (
            <Card key={doc.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between">
                  <div className="h-10 w-10 rounded-xl border border-slate-200 bg-[#F8FAFC] flex items-center justify-center">
                    {renderIcon(doc.fileType)}
                  </div>
                  {renderStatus(doc.status)}
                </div>
                <p className="mt-3 text-xs font-semibold text-[#0F172A] truncate">
                  {doc.fileName}
                </p>
                <p className="text-[11px] text-[#3B82F6] mt-0.5">
                  {CATEGORY_LABELS[doc.category]}
                </p>
                <p className="text-[11px] text-[#64748B] mt-2 line-clamp-2">{doc.summary}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#64748B]">
                <span>{doc.uploadDate}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    className="rounded-lg p-1.5 hover:bg-slate-100 text-[#172554]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDownload(doc)}
                    className="rounded-lg p-1.5 hover:bg-slate-100 text-[#3B82F6]"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.fileName || ''}
        subtitle={previewDoc ? `${CATEGORY_LABELS[previewDoc.category]} · ${previewDoc.uploadDate}` : ''}
      >
        {previewDoc && (
          <div className="space-y-4 text-xs">
            <DocumentPreview
              url={(previewDoc as typeof previewDoc & { previewUrl?: string }).previewUrl}
              fileName={previewDoc.fileName}
              className="h-[420px]"
            />
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <Badge variant="neutral">
                  {previewDoc.fileType} · {previewDoc.fileSize}
                </Badge>
                {renderStatus(previewDoc.status)}
              </div>
              <p className="text-sm font-semibold text-[#0F172A]">{previewDoc.summary}</p>
              {previewDoc.amountTnd && (
                <p className="text-[#172554] font-semibold tabular-nums">
                  Montant : {formatTND(previewDoc.amountTnd, language)}
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => handleDownload(previewDoc)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.documents.download}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

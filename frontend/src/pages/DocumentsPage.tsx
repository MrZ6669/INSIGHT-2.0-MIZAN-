import React, { useMemo, useRef, useState } from 'react';
import { ClientFolderBar, useClientFolder } from '../components/ui/ClientFolderBar';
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
  Trash2,
  Upload,
} from 'lucide-react';
import { DocumentViewer } from '../components/ui/DocumentViewer';
import { ExcelExportButton } from '../components/ui/ExcelExportButton';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { formatTND, downloadOriginal } from '../utils/formatters';
import type { DocumentCategory, DocumentStatus, ManagedDocument } from '../types';

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  invoices: 'Factures',
  bank_statements: 'Relevés bancaires',
  receipts: 'Reçus',
  tax_documents: 'Documents fiscaux',
  supporting_documents: 'Pièces justificatives',
};

export const DocumentsPage: React.FC = () => {
  const {
    t,
    language,
    currentUser,
    documents: all_documents,
    setDocuments,
    clientCompanies,
    deleteClientFile,
    addToast,
    logActivity,
  } = useApp();
  const folder = useClientFolder();
  const documents = folder.filter(all_documents);

  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DocumentStatus>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [previewDoc, setPreviewDoc] = useState<ManagedDocument | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedDocument | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((d) => {
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (clientFilter !== 'all' && d.client !== clientFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (dateFilter && d.uploadDate !== dateFilter) return false;
      if (!q) return true;
      return (
        d.fileName.toLowerCase().includes(q) ||
        d.client.toLowerCase().includes(q) ||
        (d.taxId || '').toLowerCase().includes(q)
      );
    });
  }, [documents, categoryFilter, clientFilter, statusFilter, dateFilter, search]);

  const handleUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const targetCompany =
      clientCompanies.find((c) => c.name === clientFilter) || clientCompanies[0];
    const added: ManagedDocument[] = Array.from(files).map((file, idx) => {
      const extRaw = file.name.split('.').pop()?.toUpperCase() || 'PDF';
      const ext = (['PDF', 'PNG', 'JPG', 'CSV'].includes(extRaw) ? extRaw : 'PDF') as
        | 'PDF'
        | 'PNG'
        | 'JPG'
        | 'CSV';
      const sizeKb = Math.max(18, Math.round(file.size / 1024));
      return {
        id: `doc-${Date.now()}-${idx}`,
        fileName: file.name,
        fileType: ext,
        fileSize: `${sizeKb} Ko`,
        category: ext === 'CSV' ? 'bank_statements' : 'invoices',
        client: targetCompany?.name || '',
        clientId: targetCompany?.id,
        uploadedByUserId: currentUser?.id,
        uploadedByRole: currentUser?.role || 'accountant',
        uploadDate: new Date().toISOString().slice(0, 10),
        status: 'analyzed',
        clientVisible: true,
        summary: 'Document indexé et classé automatiquement par Document Agent.',
      };
    });

    setDocuments((prev) => [...added, ...prev]);
    logActivity({
      actorType: 'user',
      actorName: currentUser?.name || '',
      action: `${added.length} document(s) ajouté(s) au coffre`,
      relatedDocument: added[0].fileName,
      client: added[0].client,
      result: 'Indexation complétée',
      approvalStatus: 'auto_logged',
    });
    addToast({
      type: 'success',
      title: 'Document(s) ajouté(s)',
      description: `${added.length} fichier(s) classés dans les archives.`,
    });
  };

  const handleDownload = (doc: ManagedDocument) => {
    const content = [
      `MIZAN AI — Fiche Document`,
      `Fichier : ${doc.fileName}`,
      `Client  : ${doc.client}`,
      `Catégorie : ${CATEGORY_LABELS[doc.category]}`,
      `Date d'import : ${doc.uploadDate}`,
      doc.amountTnd ? `Montant : ${formatTND(doc.amountTnd, language)}` : '',
      doc.taxId ? `Matricule fiscal : ${doc.taxId}` : '',
      `Résumé IA : ${doc.summary}`,
    ]
      .filter(Boolean)
      .join('\n');
    void content; void downloadOriginal((doc as { previewUrl?: string }).previewUrl, doc.fileName);
    addToast({
      type: 'info',
      title: 'Téléchargement lancé',
      description: doc.fileName,
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.id.startsWith('doc-cf')) {
      deleteClientFile(deleteTarget.id.replace(/^doc-/, ''));
    } else {
      setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id));
      addToast({
        type: 'warning',
        title: 'Document supprimé',
        description: deleteTarget.fileName,
      });
    }
    logActivity({
      actorType: 'user',
      actorName: currentUser?.name || '',
      action: `Suppression du document ${deleteTarget.fileName}`,
      relatedDocument: deleteTarget.fileName,
      client: deleteTarget.client,
      result: 'Document retiré du coffre',
      approvalStatus: 'auto_logged',
    });
    setDeleteTarget(null);
  };

  const renderStatus = (status: DocumentStatus) => {
    if (status === 'analyzed' || status === 'validated') return <Badge variant="success">Validé</Badge>;
    if (status === 'needs_review') return <Badge variant="warning">À vérifier</Badge>;
    if (status === 'processing' || status === 'received') return <Badge variant="primary">En cours</Badge>;
    if (status === 'pending') return <Badge variant="neutral">En attente</Badge>;
    return <Badge variant="danger">Rejeté / Erreur</Badge>;
  };

  const renderTypeIcon = (fileType: string) => {
    if (fileType === 'CSV') return <FileSpreadsheet className="h-4 w-4 text-[#16A34A]" />;
    if (fileType === 'PNG' || fileType === 'JPG')
      return <ImageIcon className="h-4 w-4 text-[#7C3AED]" />;
    return <FileText className="h-4 w-4 text-[#3B82F6]" />;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <ClientFolderBar items={all_documents} folder={folder} />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.documents.title}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.documents.subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <ExcelExportButton clientId={folder.clientId || undefined} />
          <input
            ref={uploadInputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.csv"
            className="hidden"
            onChange={(e) => handleUpload(e.target.files)}
          />
          <button
            onClick={() => uploadInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>{t.documents.uploadDoc}</span>
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setCategoryFilter('all')}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
            categoryFilter === 'all'
              ? 'bg-[#172554] text-white'
              : 'bg-white border border-slate-200 text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          {t.documents.allTypes} ({documents.length})
        </button>
        {(Object.keys(CATEGORY_LABELS) as DocumentCategory[]).map((cat) => {
          const count = documents.filter((d) => d.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#172554] text-white'
                  : 'bg-white border border-slate-200 text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {CATEGORY_LABELS[cat]} ({count})
            </button>
          );
        })}
      </div>

      {/* Search & Filters + Grid/List Toggle */}
      <Card padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.documents.searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">{t.documents.allClients}</option>
            {clientCompanies.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | DocumentStatus)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:outline-none"
          >
            <option value="all">{t.documents.allStatuses}</option>
            <option value="analyzed">Analysé</option>
            <option value="validated">Validé</option>
            <option value="processing">En cours</option>
            <option value="needs_review">À vérifier</option>
            <option value="pending">En attente</option>
            <option value="rejected">Rejeté</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none"
          />
          {dateFilter && (
            <button
              onClick={() => setDateFilter('')}
              className="text-xs text-[#3B82F6] hover:underline"
            >
              Réinitialiser date
            </button>
          )}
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

      {/* Documents List or Grid */}
      {filteredDocs.length === 0 ? (
        <Card className="py-12 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">Aucun document correspondant</p>
          <p className="text-xs text-[#64748B] mt-1">
            Modifiez vos filtres ou importez une nouvelle pièce comptable.
          </p>
        </Card>
      ) : viewMode === 'list' ? (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                  <th className="px-4 py-3 text-start">Nom du fichier</th>
                  <th className="px-4 py-3 text-start">{t.common.client}</th>
                  <th className="px-4 py-3 text-start">Catégorie</th>
                  <th className="px-4 py-3 text-start">{t.common.date}</th>
                  <th className="px-4 py-3 text-start">Type</th>
                  <th className="px-4 py-3 text-start">Statut IA</th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0">
                          {renderTypeIcon(doc.fileType)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate max-w-[260px]">
                            {doc.fileName}
                          </p>
                          <p className="text-[11px] text-[#64748B]">{doc.fileSize}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#0F172A] whitespace-nowrap">
                      {doc.client}
                    </td>
                    <td className="px-4 py-3 text-[#64748B] whitespace-nowrap">
                      {CATEGORY_LABELS[doc.category]}
                    </td>
                    <td className="px-4 py-3 text-[#64748B] whitespace-nowrap tabular-nums">
                      {doc.uploadDate}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge variant="neutral">{doc.fileType}</Badge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{renderStatus(doc.status)}</td>
                    <td className="px-4 py-3 text-end whitespace-nowrap">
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
                        <button
                          onClick={() => setDeleteTarget(doc)}
                          title={t.documents.delete}
                          className="rounded-lg p-1.5 text-[#64748B] hover:bg-rose-50 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-4 w-4" />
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredDocs.map((doc) => (
            <Card key={doc.id} className="flex flex-col justify-between hover:border-[#3B82F6]/40 transition-all">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="h-10 w-10 rounded-xl border border-slate-200 bg-[#F8FAFC] flex items-center justify-center">
                    {renderTypeIcon(doc.fileType)}
                  </div>
                  {renderStatus(doc.status)}
                </div>
                <p className="mt-3 text-xs font-semibold text-[#0F172A] truncate" title={doc.fileName}>
                  {doc.fileName}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#3B82F6]">{doc.client}</p>
                <p className="mt-2 text-[11px] text-[#64748B] line-clamp-2">{doc.summary}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#64748B]">
                <span>
                  {doc.uploadDate} · {doc.fileType}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    className="rounded-lg p-1.5 hover:bg-slate-100 text-[#172554]"
                    aria-label={t.documents.preview}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDownload(doc)}
                    className="rounded-lg p-1.5 hover:bg-slate-100 text-[#3B82F6]"
                    aria-label={t.documents.download}
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(doc)}
                    className="rounded-lg p-1.5 hover:bg-rose-50 text-[#DC2626]"
                    aria-label={t.documents.delete}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      <DocumentViewer
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.fileName || ''}
        subtitle={previewDoc ? `${previewDoc.client} · ${CATEGORY_LABELS[previewDoc.category]}` : ''}
        url={(previewDoc as (typeof previewDoc & { previewUrl?: string }) | null)?.previewUrl}
        fileName={previewDoc?.fileName || ''}
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="neutral">{previewDoc.fileType} · {previewDoc.fileSize}</Badge>
                {renderStatus(previewDoc.status)}
              </div>
              <p className="text-sm font-semibold text-[#0F172A]">{previewDoc.summary}</p>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/70">
                <div>
                  <span className="text-[#64748B]">Date d’import :</span>{' '}
                  <strong className="text-[#0F172A]">{previewDoc.uploadDate}</strong>
                </div>
                {previewDoc.amountTnd && (
                  <div>
                    <span className="text-[#64748B]">Montant :</span>{' '}
                    <strong className="text-[#172554] tabular-nums">
                      {formatTND(previewDoc.amountTnd, language)}
                    </strong>
                  </div>
                )}
                {previewDoc.taxId && (
                  <div className="col-span-2">
                    <span className="text-[#64748B]">Matricule fiscal :</span>{' '}
                    <strong className="font-mono text-[#0F172A]">{previewDoc.taxId}</strong>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2">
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
      </DocumentViewer>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t.documents.confirmDeleteTitle}
        subtitle={t.documents.confirmDeleteDesc}
      >
        {deleteTarget && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-semibold text-[#DC2626]">
              {deleteTarget.fileName} ({deleteTarget.client})
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B] hover:bg-slate-50"
              >
                {t.documents.cancel}
              </button>
              <button
                onClick={confirmDelete}
                className="rounded-xl bg-[#DC2626] px-4 py-2 font-semibold text-white hover:bg-[#B91C1C]"
              >
                {t.documents.confirm}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

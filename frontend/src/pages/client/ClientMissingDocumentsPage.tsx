import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import type { MissingDocumentRequest } from '../../types';

export const ClientMissingDocumentsPage: React.FC = () => {
  const { t, currentUser, missingDocRequests, uploadMissingDocument, addToast } = useApp();
  const [activeUploadId, setActiveUploadId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const clientId = currentUser?.clientId || 'comp-carthage';
  const myMissingList = missingDocRequests.filter((m) => m.clientId === clientId);

  const pendingCount = myMissingList.filter((m) => m.status === 'pending').length;

  const triggerUpload = (id: string) => {
    setActiveUploadId(id);
    fileInputRef.current?.click();
  };

  const handleFileChange = (files: FileList | null) => {
    if (!files || files.length === 0 || !activeUploadId) return;
    const file = files[0];
    const extRaw = file.name.split('.').pop()?.toUpperCase() || 'PDF';
    if (!['PDF', 'PNG', 'JPG', 'JPEG', 'CSV'].includes(extRaw)) {
      addToast({
        type: 'error',
        title: 'Format non supporté',
        description: 'Veuillez déposer un fichier PDF, PNG, JPG ou CSV.',
      });
      return;
    }
    const ext = (extRaw === 'JPEG' ? 'JPG' : extRaw) as 'PDF' | 'PNG' | 'JPG' | 'CSV';
    const kb = Math.max(18, Math.round(file.size / 1024));
    uploadMissingDocument(activeUploadId, {
      fileName: file.name,
      realFile: file,
      fileType: ext,
      fileSize: kb > 1024 ? `${(kb / 1024).toFixed(1)} Mo` : `${kb} Ko`,
    });
    setActiveUploadId(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const renderStatus = (item: MissingDocumentRequest) => {
    if (item.status === 'verified') {
      return (
        <Badge variant="success">
          <CheckCircle2 className="h-3 w-3" /> Vérifié
        </Badge>
      );
    }
    if (item.status === 'uploaded') {
      return (
        <Badge variant="primary">
          <Clock className="h-3 w-3" /> Transmis au comptable
        </Badge>
      );
    }
    return (
      <Badge variant="warning">
        <AlertCircle className="h-3 w-3" /> À fournir
      </Badge>
    );
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.clientPages.missingDocsTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.clientPages.missingDocsSubtitle}</p>
        </div>

        <Badge variant={pendingCount > 0 ? 'warning' : 'success'}>
          {pendingCount > 0
            ? `${pendingCount} pièce(s) attendue(s)`
            : 'Toutes les pièces ont été transmises'}
        </Badge>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.csv"
        className="hidden"
        onChange={(e) => handleFileChange(e.target.files)}
      />

      {myMissingList.length === 0 ? (
        <Card className="py-12 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#16A34A]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">
            Aucun document manquant demandé
          </p>
          <p className="text-xs text-[#64748B] mt-1">
            Votre dossier comptable est actuellement complet.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myMissingList.map((item) => (
            <Card
              key={item.id}
              className={`flex flex-col justify-between space-y-4 ${
                item.status === 'pending' ? 'border-[#F59E0B]/35' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-semibold text-[#3B82F6]">
                      {item.requestId}
                    </span>
                    <h2 className="text-sm font-semibold text-[#0F172A] mt-0.5">
                      {item.documentName}
                    </h2>
                  </div>
                  {renderStatus(item)}
                </div>

                <p className="text-xs font-medium text-[#172554]">
                  Dossier : {item.requestSubject}
                </p>

                <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3 text-xs text-[#64748B] leading-relaxed">
                  <strong className="text-[#0F172A]">Motif :</strong> {item.reason}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                  <span>
                    Demandé le {item.requestedAt} par <strong>{item.accountantName}</strong>
                  </span>
                  {item.deadline && (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#B45309]">
                      <Calendar className="h-3 w-3" /> Échéance : {item.deadline}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                {item.uploadedFileName ? (
                  <div className="flex items-center gap-2 text-xs text-[#16A34A] font-medium min-w-0">
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.uploadedFileName}</span>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#64748B]">
                    Formats : PDF, PNG, JPG, CSV
                  </span>
                )}

                {item.status === 'pending' && (
                  <button
                    onClick={() => triggerUpload(item.id)}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Déposer le fichier</span>
                  </button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  Landmark,
  Receipt,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import type { ClientRequest, PriorityLevel } from '../../types';

type ReqType = NonNullable<ClientRequest['requestType']>;

const REQUEST_TYPES: {
  id: ReqType;
  label: string;
  desc: string;
  icon: React.ElementType;
}[] = [
  {
    id: 'invoice_processing',
    label: 'Traitement de factures',
    desc: 'Comptabilisation et vérification TVA de vos factures achats ou ventes',
    icon: Receipt,
  },
  {
    id: 'bank_analysis',
    label: 'Analyse de relevé bancaire',
    desc: 'Rapprochement de vos mouvements bancaires',
    icon: Landmark,
  },
  {
    id: 'tax_documentation',
    label: 'Documentation & Déclaration fiscale',
    desc: 'Déclaration mensuelle TVA, retenue à la source, CNSS ou attestation',
    icon: FileSpreadsheet,
  },
  {
    id: 'accounting_question',
    label: 'Question comptable',
    desc: 'Demande de conseil à votre expert-comptable dédié',
    icon: HelpCircle,
  },
  {
    id: 'other',
    label: 'Autre demande',
    desc: 'Transmission de contrat, extrait RNE ou dossier spécifique',
    icon: FileText,
  },
];

export const ClientNewRequestPage: React.FC = () => {
  const { t, currentUser, clientCompanies, accountants, submitClientRequest, addToast } = useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [realFiles, setRealFiles] = useState<File[]>([]);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [requestType, setRequestType] = useState<ReqType>('invoice_processing');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [period, setPeriod] = useState('Décembre 2026');
  const [priority, setPriority] = useState<PriorityLevel>('normal');
  const [files, setFiles] = useState<
    { fileName: string; fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV'; fileSize: string }[]
  >([]);
  const [submittedRequest, setSubmittedRequest] = useState<ClientRequest | null>(null);

  const company = clientCompanies.find((c) => c.id === currentUser?.clientId);
  const assignedAcc = accountants.find((a) => a.id === company?.assignedAccountantId);
  const selectedTypeObj = REQUEST_TYPES.find((rt) => rt.id === requestType)!;

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const allowed = ['PDF', 'PNG', 'JPG', 'JPEG', 'CSV'];
    const added: { fileName: string; fileType: 'PDF' | 'PNG' | 'JPG' | 'CSV'; fileSize: string }[] = [];

    Array.from(fileList).forEach((f) => {
      const extRaw = f.name.split('.').pop()?.toUpperCase() || 'PDF';
      if (!allowed.includes(extRaw)) {
        addToast({
          type: 'error',
          title: 'Format non supporté',
          description: `${f.name} — Formats acceptés : PDF, PNG, JPG, CSV.`,
        });
        return;
      }
      const ext = (extRaw === 'JPEG' ? 'JPG' : extRaw) as 'PDF' | 'PNG' | 'JPG' | 'CSV';
      const kb = Math.max(15, Math.round(f.size / 1024));
      setRealFiles((prev) => [...prev, f]);
      added.push({
        fileName: f.name,
        fileType: ext,
        fileSize: kb > 1024 ? `${(kb / 1024).toFixed(1)} Mo` : `${kb} Ko`,
      });
    });

    if (added.length > 0) {
      setFiles((prev) => [...prev, ...added]);
    }
  };

  const handleSubmit = () => {
    const created = submitClientRequest({
      requestType,
      category: selectedTypeObj.label,
      subject,
      description,
      period,
      priority,
      files,
      realFiles,
    });
    if (created) {
      setSubmittedRequest(created);
    }
  };

  if (submittedRequest) {
    return (
      <div className="max-w-2xl mx-auto py-8 animate-fade-slide-up">
        <Card className="text-center p-8 space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#16A34A]/10 text-[#16A34A]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <Badge variant="success">Demande enregistrée · {submittedRequest.id}</Badge>
            <h1 className="mt-3 text-xl font-semibold text-[#0F172A]">
              Votre demande a été transmise à {assignedAcc?.name || 'votre comptable'}
            </h1>
            <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">
              Référence <strong className="font-mono text-[#172554]">{submittedRequest.id}</strong> ·{' '}
              {submittedRequest.subject} · {files.length} document(s) joint(s).
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => navigate('/client/tracking')}
              className="rounded-xl bg-[#172554] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors"
            >
              Suivre l’avancement
            </button>
            <button
              onClick={() => navigate('/client/requests')}
              className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] transition-colors"
            >
              Voir mes demandes
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          {t.clientPages.newRequestTitle}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">{t.clientPages.newRequestSubtitle}</p>
      </div>

      {/* 4-Step Progress Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { num: 1, title: 'Type de demande' },
          { num: 2, title: 'Détails & période' },
          { num: 3, title: 'Pièces jointes' },
          { num: 4, title: 'Vérification' },
        ].map((s) => {
          const isCurrent = step === s.num;
          const isDone = step > s.num;
          return (
            <div
              key={s.num}
              className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 text-xs transition-all ${
                isCurrent
                  ? 'border-[#172554] bg-[#172554] text-white shadow-sm'
                  : isDone
                  ? 'border-[#16A34A]/30 bg-[#16A34A]/10 text-[#15803D]'
                  : 'border-slate-200 bg-white text-[#64748B]'
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  isCurrent
                    ? 'bg-white text-[#172554]'
                    : isDone
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                {isDone ? <Check className="h-3.5 w-3.5" /> : s.num}
              </span>
              <span className="font-semibold truncate">{s.title}</span>
            </div>
          );
        })}
      </div>

      <Card className="p-6 space-y-6">
        {/* Step 1: Select Request Type */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              1. Quel est l’objet de votre demande ?
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {REQUEST_TYPES.map((rt) => {
                const Icon = rt.icon;
                const active = requestType === rt.id;
                return (
                  <button
                    type="button"
                    key={rt.id}
                    onClick={() => setRequestType(rt.id)}
                    className={`text-start rounded-2xl border p-4 transition-all ${
                      active
                        ? 'border-[#3B82F6] bg-[#3B82F6]/[0.05] ring-1 ring-[#3B82F6]/25'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          active
                            ? 'bg-[#172554] text-white'
                            : 'bg-slate-100 text-[#172554]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-sm font-semibold text-[#0F172A]">{rt.label}</span>
                    </div>
                    <p className="mt-2 text-xs text-[#64748B] leading-relaxed">{rt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Details */}
        {step === 2 && (
          <div className="space-y-4 text-xs">
            <h2 className="text-base font-semibold text-[#0F172A]">
              2. Précisez votre demande
            </h2>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Sujet *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Ex: Traitement factures fournisseurs Décembre 2026"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Période concernée
                </label>
                <input
                  type="text"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  placeholder="Ex: Décembre 2026 / T4 2026"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">Priorité</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-[#0F172A] focus:outline-none"
                >
                  <option value="low">Basse</option>
                  <option value="normal">Normale</option>
                  <option value="high">Haute</option>
                  <option value="urgent">Urgente (échéance proche)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Description *</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Expliquez brièvement votre besoin à votre comptable..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-sm text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        )}

        {/* Step 3: Upload Supporting Documents */}
        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              3. Joignez vos justificatifs (PDF, PNG, JPG, CSV)
            </h2>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilesSelected(e.dataTransfer.files);
              }}
              className="cursor-pointer rounded-2xl border-2 border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center hover:border-[#3B82F6] transition-colors"
            >
              <UploadCloud className="mx-auto h-8 w-8 text-[#3B82F6]" />
              <p className="mt-2 text-sm font-semibold text-[#0F172A]">
                Cliquez ou déposez vos fichiers ici
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Formats supportés : PDF, PNG, JPG, CSV
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.csv"
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
            </div>

            {files.length > 0 && (
              <div className="space-y-2">
                {files.map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-4 w-4 text-[#3B82F6]" />
                      <span className="font-semibold text-[#0F172A]">{f.fileName}</span>
                      <Badge variant="neutral">{f.fileType}</Badge>
                      <span className="text-[#64748B]">{f.fileSize}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setFiles((prev) => prev.filter((_, i) => i !== idx)); setRealFiles((prev) => prev.filter((_, i) => i !== idx)); }}
                      className="text-slate-400 hover:text-[#DC2626]"
                      aria-label="Retirer fichier"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 4: Review and Submit */}
        {step === 4 && (
          <div className="space-y-4 text-xs">
            <h2 className="text-base font-semibold text-[#0F172A]">
              4. Vérifiez avant envoi
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                <p className="text-[#64748B]">Entreprise</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{company?.name}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                <p className="text-[#64748B]">Type & Période</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">
                  {selectedTypeObj.label} · {period}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 sm:col-span-2">
                <p className="text-[#64748B]">Sujet</p>
                <p className="font-semibold text-[#0F172A] mt-0.5">{subject}</p>
                <p className="text-[#64748B] mt-1">{description}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 p-3">
              <p className="font-semibold text-[#0F172A] mb-1">
                Documents joints ({files.length})
              </p>
              {files.length === 0 ? (
                <p className="text-[#64748B]">Aucun document joint pour le moment.</p>
              ) : (
                <ul className="space-y-1 text-[#172554]">
                  {files.map((f, i) => (
                    <li key={i}>
                      • {f.fileName} ({f.fileSize})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-50 disabled:opacity-40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Précédent</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 2 && (!subject.trim() || !description.trim())) {
                  addToast({
                    type: 'warning',
                    title: 'Champs requis',
                    description: 'Veuillez saisir un sujet et une description.',
                  });
                  return;
                }
                setStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
            >
              <span>Suivant</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#15803D]"
            >
              <Check className="h-4 w-4" />
              <span>Soumettre la demande</span>
            </button>
          )}
        </div>
      </Card>
    </div>
  );
};

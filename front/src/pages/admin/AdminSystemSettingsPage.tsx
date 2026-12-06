import React, { useState } from 'react';
import {
  Bell,
  Cpu,
  Database,
  Globe,
  Lock,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';
import type { Language, SystemSettingsConfig } from '../../types';

export const AdminSystemSettingsPage: React.FC = () => {
  const { t, setLanguage, systemSettings, updateSystemSettings } = useApp();
  const [overrides, setOverrides] = useState<Partial<SystemSettingsConfig>>({});
  const draft: SystemSettingsConfig = { ...systemSettings, ...overrides };
  const setDraft = (next: SystemSettingsConfig) => setOverrides(next);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateSystemSettings(draft);
    setLanguage(draft.defaultLanguage);
    setOverrides({});
  };

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          {t.adminPages.settingsTitle}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">{t.adminPages.settingsSubtitle}</p>
      </div>

      {/* Clear distinction vs Accountant firm settings */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#7C3AED]/25 bg-[#7C3AED]/[0.05] px-4 py-3 text-xs text-[#172554]">
        <ShieldAlert className="h-4 w-4 text-[#7C3AED] shrink-0 mt-0.5" />
        <span>
          <strong>Configuration globale Plateforme :</strong> ces paramètres gouvernent l’ensemble
          de ComptaFlow AI (tous cabinets, comptes clients, seuils OCR et règles de sécurité),
          indépendamment des préférences locales du cabinet comptable (<span className="font-mono">/settings</span>).
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Platform Identity */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Globe className="h-4 w-4 text-[#172554]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Identité de la plateforme & Langue
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Nom de la plateforme
              </label>
              <input
                type="text"
                value={draft.platformName}
                onChange={(e) => setDraft({ ...draft, platformName: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                E-mail support plateforme
              </label>
              <input
                type="email"
                value={draft.supportEmail}
                onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Langue par défaut du portail
              </label>
              <select
                value={draft.defaultLanguage}
                onChange={(e) =>
                  setDraft({ ...draft, defaultLanguage: e.target.value as Language })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:outline-none"
              >
                <option value="fr">Français (FR)</option>
                <option value="en">English (EN)</option>
                <option value="ar">العربية (AR · RTL)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Devise fiscale</label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-[#172554]">
                Dinar Tunisien (TND)
              </div>
            </div>
          </div>
        </Card>

        {/* AI Processing & OCR Threshold */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Cpu className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Traitement IA & Seuil de confiance OCR
            </h2>
          </div>

          <div className="space-y-4 text-xs">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-[#0F172A]">
                  Seuil minimal de confiance OCR (Document Agent)
                </span>
                <span className="font-bold text-[#172554] tabular-nums">
                  {draft.ocrConfidenceThreshold}%
                </span>
              </div>
              <input
                type="range"
                min={70}
                max={99}
                value={draft.ocrConfidenceThreshold}
                onChange={(e) =>
                  setDraft({ ...draft, ocrConfidenceThreshold: Number(e.target.value) })
                }
                className="w-full accent-[#172554]"
              />
            </div>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="font-semibold text-[#0F172A]">Pré-classification automatique IA</p>
                <p className="text-[#64748B]">
                  Classe automatiquement les factures, relevés et quittances à l’import.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.aiAutoPreClassify}
                onChange={(e) => setDraft({ ...draft, aiAutoPreClassify: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#172554]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="font-semibold text-[#0F172A]">
                  Approbation comptable obligatoire (Human-in-the-Loop)
                </p>
                <p className="text-[#64748B]">
                  Impose le passage par le Centre de validation avant toute écriture sensible.
                </p>
              </div>
              <input
                type="checkbox"
                checked={draft.requireHumanValidation}
                onChange={(e) =>
                  setDraft({ ...draft, requireHumanValidation: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-[#172554]"
              />
            </label>
          </div>
        </Card>

        {/* Notifications & Data Retention */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Bell className="h-4 w-4 text-[#F59E0B]" />
              <h2 className="text-sm font-semibold text-[#0F172A]">Notifications</h2>
            </div>
            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="font-medium text-[#0F172A]">Notifications e-mail système</span>
                <input
                  type="checkbox"
                  checked={draft.emailNotifications}
                  onChange={(e) => setDraft({ ...draft, emailNotifications: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-[#172554]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span className="font-medium text-[#0F172A]">Alertes anomalies critiques</span>
                <input
                  type="checkbox"
                  checked={draft.criticalAnomalyAlerts}
                  onChange={(e) =>
                    setDraft({ ...draft, criticalAnomalyAlerts: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-[#172554]"
                />
              </label>
            </div>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Database className="h-4 w-4 text-[#16A34A]" />
              <h2 className="text-sm font-semibold text-[#0F172A]">Rétention des données</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Journaux d’audit (ans)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={draft.auditRetentionYears}
                  onChange={(e) =>
                    setDraft({ ...draft, auditRetentionYears: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Archives fiscales (ans)
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={draft.documentRetentionYears}
                  onChange={(e) =>
                    setDraft({ ...draft, documentRetentionYears: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Security & Access */}
        <Card className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lock className="h-4 w-4 text-[#DC2626]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">Sécurité & Contrôle d’accès</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 cursor-pointer">
              <span className="font-semibold text-[#0F172A]">MFA obligatoire (Admin & Comptables)</span>
              <input
                type="checkbox"
                checked={draft.mfaRequired}
                onChange={(e) => setDraft({ ...draft, mfaRequired: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#172554]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 cursor-pointer">
              <span className="font-semibold text-[#0F172A]">Dépôt autonome Portail Client</span>
              <input
                type="checkbox"
                checked={draft.allowClientSelfUpload}
                onChange={(e) => setDraft({ ...draft, allowClientSelfUpload: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#172554]"
              />
            </label>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Expiration de session (minutes)
              </label>
              <input
                type="number"
                min={15}
                max={240}
                value={draft.sessionTimeoutMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, sessionTimeoutMinutes: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A]"
              />
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
          >
            <Save className="h-4 w-4" />
            <span>{t.common.save}</span>
          </button>
        </div>
      </form>
    </div>
  );
};

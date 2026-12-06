import React, { useState } from 'react';
import { Building2, Globe, Save, ShieldCheck, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import type { Language } from '../types';

export const SettingsPage: React.FC = () => {
  const {
    t,
    language,
    setLanguage,
    autoThreshold,
    setAutoThreshold,
    requireValidationForAll,
    setRequireValidationForAll,
    addToast,
  } = useApp();

  const [firmName, setFirmName] = useState('Cabinet Ben Ali & Associés');
  const [fiscalId, setFiscalId] = useState('1209481/M/A/000');
  const [email, setEmail] = useState('sarah.benali@comptaflow.tn');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addToast({
      type: 'success',
      title: 'Paramètres enregistrés',
      description: 'Les préférences du cabinet et des agents IA ont été mises à jour.',
    });
  };

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          {t.nav.settings}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Configuration du cabinet, gouvernance des agents IA et préférences régionales
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        <Card className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="h-4 w-4 text-[#172554]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">Profil du cabinet & compte</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Nom du cabinet</label>
              <input
                type="text"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Matricule fiscal du cabinet
              </label>
              <input
                type="text"
                value={fiscalId}
                onChange={(e) => setFiscalId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Expert-Comptable responsable
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[#0F172A]">
                <User className="h-3.5 w-3.5 text-[#64748B]" />
                <span>Sarah Ben Ali — {t.nav.role}</span>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">E-mail professionnel</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShieldCheck className="h-4 w-4 text-[#7C3AED]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Gouvernance Human-in-the-Loop des agents IA
            </h2>
          </div>

          <div className="space-y-4 text-xs">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="font-semibold text-[#0F172A]">
                  Validation humaine obligatoire avant toute écriture ou rejet
                </p>
                <p className="text-[#64748B] mt-0.5">
                  Empêche les agents IA d’exécuter automatiquement des actions comptables sensibles.
                </p>
              </div>
              <input
                type="checkbox"
                checked={requireValidationForAll}
                onChange={(e) => setRequireValidationForAll(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#172554]"
              />
            </label>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-[#0F172A]">
                  Seuil minimal de suggestion Reconciliation Agent
                </span>
                <span className="font-bold text-[#172554] tabular-nums">{autoThreshold}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={99}
                value={autoThreshold}
                onChange={(e) => setAutoThreshold(Number(e.target.value))}
                className="w-full accent-[#172554]"
              />
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Globe className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">Langue & Devise par défaut</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(['fr', 'en', 'ar'] as Language[]).map((lang) => (
              <button
                type="button"
                key={lang}
                onClick={() => setLanguage(lang)}
                className={`rounded-xl px-4 py-2 font-semibold transition-colors ${
                  language === lang
                    ? 'bg-[#172554] text-white'
                    : 'border border-slate-200 bg-white text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {lang === 'fr' ? 'Français (FR)' : lang === 'en' ? 'English (EN)' : 'العربية (AR · RTL)'}
              </button>
            ))}
            <span className="ms-auto rounded-xl bg-[#F8FAFC] border border-slate-200 px-3 py-2 font-semibold text-[#0F172A]">
              Devise : Dinar Tunisien (TND)
            </span>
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

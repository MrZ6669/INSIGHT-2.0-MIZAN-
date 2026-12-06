import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import type { ClientInvoicingSettings } from '../../../types';

export const InvoicingSettingsPage: React.FC = () => {
  const { currentUser, getClientInvoicingSettings, updateClientInvoicingSettings } = useApp();
  const clientId = currentUser?.clientId || 'comp-carthage';
  const baseSettings = getClientInvoicingSettings(clientId);

  const [overrides, setOverrides] = useState<Partial<ClientInvoicingSettings>>({});
  const draft: ClientInvoicingSettings = { ...baseSettings, ...overrides };
  const [vatRatesText, setVatRatesText] = useState(baseSettings.availableVatRates.join(', '));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRates = vatRatesText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n) && n >= 0);

    updateClientInvoicingSettings(clientId, {
      ...draft,
      availableVatRates: parsedRates.length > 0 ? parsedRates : draft.availableVatRates,
    });
    setOverrides({});
  };

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          Paramètres de facturation
        </h1>
        <p className="text-sm text-[#64748B] mt-1">
          Configurez votre identité visuelle, la numérotation, les taux de TVA, le timbre fiscal et vos coordonnées bancaires.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5 text-xs">
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Identité & Mentions sur factures</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Initiales / Logo texte</label>
              <input
                type="text"
                maxLength={4}
                value={draft.logoText}
                onChange={(e) => setOverrides({ ...overrides, logoText: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Sous-titre en-tête</label>
              <input
                type="text"
                value={draft.headerSubtitle}
                onChange={(e) => setOverrides({ ...overrides, headerSubtitle: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#0F172A] mb-1">RIB / Coordonnées bancaires</label>
              <input
                type="text"
                value={draft.ribBankInfo}
                onChange={(e) => setOverrides({ ...overrides, ribBankInfo: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#0F172A] mb-1">Pied de page légal</label>
              <textarea
                rows={2}
                value={draft.footerNote}
                onChange={(e) => setOverrides({ ...overrides, footerNote: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">Numérotation & Paramètres fiscaux configurables</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Préfixe Facture</label>
              <input
                type="text"
                value={draft.invoicePrefix}
                onChange={(e) => setOverrides({ ...overrides, invoicePrefix: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Préfixe Devis</label>
              <input
                type="text"
                value={draft.quotePrefix}
                onChange={(e) => setOverrides({ ...overrides, quotePrefix: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Préfixe BL</label>
              <input
                type="text"
                value={draft.deliveryPrefix}
                onChange={(e) => setOverrides({ ...overrides, deliveryPrefix: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Préfixe Avoir</label>
              <input
                type="text"
                value={draft.creditPrefix}
                onChange={(e) => setOverrides({ ...overrides, creditPrefix: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Timbre fiscal par défaut (TND)</label>
              <input
                type="number"
                step="0.100"
                min="0"
                value={draft.defaultTimbreFiscal}
                onChange={(e) =>
                  setOverrides({ ...overrides, defaultTimbreFiscal: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">TVA par défaut (%)</label>
              <input
                type="number"
                value={draft.defaultVatRate}
                onChange={(e) =>
                  setOverrides({ ...overrides, defaultVatRate: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Taux TVA disponibles (%)</label>
              <input
                type="text"
                value={vatRatesText}
                onChange={(e) => setVatRatesText(e.target.value)}
                placeholder="0, 7, 13, 19"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Conditions de paiement par défaut</label>
            <input
              type="text"
              value={draft.defaultPaymentTerms}
              onChange={(e) => setOverrides({ ...overrides, defaultPaymentTerms: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
            />
          </div>
        </Card>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-5 py-2.5 font-semibold text-white hover:bg-[#1E3A8A] shadow-sm"
          >
            <Save className="h-4 w-4" />
            <span>Enregistrer les paramètres</span>
          </button>
        </div>
      </form>
    </div>
  );
};

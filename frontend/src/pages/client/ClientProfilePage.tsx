import React, { useState } from 'react';
import { formatPhoneInput, phoneError } from '../../utils/validation';
import { Building2, Lock, Mail, Phone, Save, ShieldCheck, UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from '../../components/ui/Card';

export const ClientProfilePage: React.FC = () => {
  const {
    t,
    currentUser,
    clientCompanies,
    accountants,
    updateClientCompanyProfile,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId) || clientCompanies[0];
  const assignedAcc = accountants.find((a) => a.id === company?.assignedAccountantId);

  const [contactPerson, setContactPerson] = useState(
    company?.contactPerson || currentUser?.name || ''
  );
  const [email, setEmail] = useState(company?.email || currentUser?.email || '');
  const [phone, setPhone] = useState(company?.phone || '');
  const [city, setCity] = useState(company?.city || '');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    updateClientCompanyProfile(company.id, {
      contactPerson: contactPerson.trim(),
      email: email.trim(),
      phone: phone.trim(),
      city: city.trim(),
    });
  };

  if (!company) return null;

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
          {t.clientPages.profileTitle}
        </h1>
        <p className="text-sm text-[#64748B] mt-1">{t.clientPages.profileSubtitle}</p>
      </div>

      {/* Protected Tax Identifiers */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#172554]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Identité légale & fiscale (verrouillée)
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
            <Lock className="h-3 w-3" /> Modifiable uniquement par l’administrateur
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] text-[#64748B]">Raison sociale</p>
            <p className="font-semibold text-[#0F172A] mt-0.5">{company.name}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] text-[#64748B]">Matricule Fiscal</p>
            <p className="font-mono font-semibold text-[#172554] mt-0.5">
              {company.matriculeFiscal}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] text-[#64748B]">Numéro RNE</p>
            <p className="font-mono font-semibold text-[#0F172A] mt-0.5">{company.rneNumber}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] text-[#64748B]">Secteur d’activité</p>
            <p className="font-semibold text-[#0F172A] mt-0.5">{company.sector}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] text-[#64748B]">Régime fiscal</p>
            <p className="font-semibold text-[#0F172A] mt-0.5">{company.taxRegime}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <p className="text-[11px] text-[#64748B]">Comptable assigné</p>
            <p className="font-semibold text-[#172554] mt-0.5 flex items-center gap-1">
              <UserCheck className="h-3.5 w-3.5 text-[#16A34A]" />
              {assignedAcc?.name || ''}
            </p>
          </div>
        </div>
      </Card>

      {/* Editable Contact Details */}
      <form onSubmit={handleSave}>
        <Card className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <ShieldCheck className="h-4 w-4 text-[#3B82F6]" />
            <h2 className="text-sm font-semibold text-[#0F172A]">Coordonnées modifiables</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">
                Personne de contact
              </label>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Adresse / Ville</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">E-mail de contact</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Téléphone</label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                  inputMode="numeric"
                  placeholder="+216 XX XXX XXX"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
                />
                {phoneError(phone, false) && <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{phoneError(phone, false)}</p>}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
            >
              <Save className="h-4 w-4" />
              <span>{t.common.save}</span>
            </button>
          </div>
        </Card>
      </form>
    </div>
  );
};

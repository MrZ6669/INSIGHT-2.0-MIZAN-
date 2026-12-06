import React, { useMemo, useState } from 'react';
import { Edit3, Mail, MapPin, Phone, Plus, Search } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Modal } from '../../../components/ui/Modal';
import { formatTND } from '../../../utils/formatters';
import type { CommercialCustomer } from '../../../types';

export const InvoicingCustomersPage: React.FC = () => {
  const {
    language,
    currentUser,
    commercialCustomers,
    salesInvoices,
    createCommercialCustomer,
    updateCommercialCustomer,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CommercialCustomer | null>(null);

  const [name, setName] = useState('');
  const [matriculeFiscal, setMatriculeFiscal] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Tunis');
  const [phone, setPhone] = useState('+216 ');
  const [email, setEmail] = useState('');
  const [contactName, setContactName] = useState('');

  const myCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return commercialCustomers.filter((c) => {
      if (c.clientId !== clientId) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.matriculeFiscal.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.contactName.toLowerCase().includes(q)
      );
    });
  }, [commercialCustomers, clientId, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setMatriculeFiscal('');
    setAddress('');
    setCity('Tunis');
    setPhone('+216 ');
    setEmail('');
    setContactName('');
    setModalOpen(true);
  };

  const openEdit = (cust: CommercialCustomer) => {
    setEditing(cust);
    setName(cust.name);
    setMatriculeFiscal(cust.matriculeFiscal);
    setAddress(cust.address);
    setCity(cust.city);
    setPhone(cust.phone);
    setEmail(cust.email);
    setContactName(cust.contactName);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      clientId,
      name: name.trim(),
      matriculeFiscal: matriculeFiscal.trim(),
      address: address.trim(),
      city: city.trim(),
      phone: phone.trim(),
      email: email.trim(),
      contactName: contactName.trim(),
    };
    if (editing) {
      updateCommercialCustomer(editing.id, payload);
    } else {
      createCommercialCustomer(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Clients commerciaux
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Répertoire des acheteurs destinataires de vos devis, bons de livraison et factures.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          <Plus className="h-4 w-4" />
          <span>Nouveau client commercial</span>
        </button>
      </div>

      <Card padding="sm">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher raison sociale, MF, ville, contact..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {myCustomers.map((cust) => {
          const billed = salesInvoices
            .filter((i) => i.clientId === clientId && i.customerId === cust.id && i.status !== 'draft')
            .reduce((s, i) => s + i.totalTtc, 0);
          return (
            <Card key={cust.id} className="flex flex-col justify-between space-y-3 text-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">{cust.name}</h3>
                    <p className="font-mono text-[11px] font-semibold text-[#172554] mt-0.5">
                      MF : {cust.matriculeFiscal || 'Particulier'}
                    </p>
                  </div>
                  <button
                    onClick={() => openEdit(cust)}
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-3 space-y-1 text-[#64748B]">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0" /> {cust.address}, {cust.city}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 shrink-0" /> {cust.phone}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0" /> {cust.email}
                  </p>
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[#64748B]">Contact : {cust.contactName || '—'}</span>
                <span className="font-bold text-[#172554] tabular-nums">
                  {formatTND(billed, language)}
                </span>
              </div>
            </Card>
          );
        })}
        {myCustomers.length === 0 && (
          <Card className="col-span-full py-10 text-center text-xs text-[#64748B]">
            Aucun client commercial enregistré. Cliquez sur « Nouveau client commercial » pour démarrer.
          </Card>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Modifier ${editing.name}` : 'Nouveau client commercial'}
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Raison sociale *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Matricule Fiscal</label>
              <input
                type="text"
                value={matriculeFiscal}
                onChange={(e) => setMatriculeFiscal(e.target.value)}
                placeholder="1504821/A/M/000"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Adresse</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Ville</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Contact</label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Téléphone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#0F172A] mb-1">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-semibold text-[#64748B]"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 font-semibold text-white hover:bg-[#1E3A8A]"
            >
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

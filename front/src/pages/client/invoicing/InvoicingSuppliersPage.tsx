import React, { useMemo, useState } from 'react';
import { Edit3, Mail, MapPin, Phone, Plus, Search } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import type { CommercialSupplier } from '../../../types';

export const InvoicingSuppliersPage: React.FC = () => {
  const { currentUser, commercialSuppliers, createCommercialSupplier, updateCommercialSupplier } =
    useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CommercialSupplier | null>(null);

  const [name, setName] = useState('');
  const [matriculeFiscal, setMatriculeFiscal] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Tunis');
  const [phone, setPhone] = useState('+216 ');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('Fournitures & Services');

  const mySuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return commercialSuppliers.filter((s) => {
      if (s.clientId !== clientId) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.matriculeFiscal.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [commercialSuppliers, clientId, search]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setMatriculeFiscal('');
    setAddress('');
    setCity('Tunis');
    setPhone('+216 ');
    setEmail('');
    setCategory('Fournitures & Services');
    setModalOpen(true);
  };

  const openEdit = (sup: CommercialSupplier) => {
    setEditing(sup);
    setName(sup.name);
    setMatriculeFiscal(sup.matriculeFiscal);
    setAddress(sup.address);
    setCity(sup.city);
    setPhone(sup.phone);
    setEmail(sup.email);
    setCategory(sup.category);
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
      category: category.trim(),
    };
    if (editing) {
      updateCommercialSupplier(editing.id, payload);
    } else {
      createCommercialSupplier(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Fournisseurs commerciaux
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Répertoire fournisseurs distinct de vos factures de vente générées.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          <Plus className="h-4 w-4" />
          <span>Nouveau fournisseur</span>
        </button>
      </div>

      <Card padding="sm">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher fournisseur, MF, catégorie..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {mySuppliers.map((sup) => (
          <Card key={sup.id} className="space-y-3 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">{sup.name}</h3>
                <p className="font-mono text-[11px] font-semibold text-[#172554] mt-0.5">
                  MF : {sup.matriculeFiscal || '—'}
                </p>
              </div>
              <button
                onClick={() => openEdit(sup)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
              >
                <Edit3 className="h-4 w-4" />
              </button>
            </div>
            <Badge variant="violet">{sup.category}</Badge>
            <div className="space-y-1 text-[#64748B]">
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0" /> {sup.address}, {sup.city}
              </p>
              <p className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 shrink-0" /> {sup.phone}
              </p>
              <p className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0" /> {sup.email}
              </p>
            </div>
          </Card>
        ))}
        {mySuppliers.length === 0 && (
          <Card className="col-span-full py-10 text-center text-xs text-[#64748B]">
            Aucun fournisseur enregistré pour votre entreprise.
          </Card>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Modifier ${editing.name}` : 'Nouveau fournisseur'}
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
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Catégorie</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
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
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#0F172A] mb-1">Adresse</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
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
            <div>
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

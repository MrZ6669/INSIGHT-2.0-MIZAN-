import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Modal } from '../../../components/ui/Modal';
import { formatTND } from '../../../utils/formatters';
import type { CatalogProduct } from '../../../types';

export const InvoicingProductsPage: React.FC = () => {
  const {
    language,
    currentUser,
    catalogProducts,
    getClientInvoicingSettings,
    createCatalogProduct,
    updateCatalogProduct,
  } = useApp();

  const clientId = currentUser?.clientId || 'comp-carthage';
  const settings = getClientInvoicingSettings(clientId);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CatalogProduct | null>(null);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Services & Contrats');
  const [type, setType] = useState<'product' | 'service'>('service');
  const [unitPriceHt, setUnitPriceHt] = useState('250');
  const [tvaRate, setTvaRate] = useState(settings.defaultVatRate);
  const [unit, setUnit] = useState('Unité');
  const [description, setDescription] = useState('');

  const myProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalogProducts.filter((p) => {
      if (p.clientId !== clientId) return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [catalogProducts, clientId, catFilter, search]);

  const categories = useMemo(
    () => Array.from(new Set(catalogProducts.filter((p) => p.clientId === clientId).map((p) => p.category))),
    [catalogProducts, clientId]
  );

  const openCreate = () => {
    setEditing(null);
    setSku(`ART-${myProducts.length + 1}`);
    setName('');
    setCategory('Services & Contrats');
    setType('service');
    setUnitPriceHt('250');
    setTvaRate(settings.defaultVatRate);
    setUnit('Unité');
    setDescription('');
    setModalOpen(true);
  };

  const openEdit = (p: CatalogProduct) => {
    setEditing(p);
    setSku(p.sku);
    setName(p.name);
    setCategory(p.category);
    setType(p.type);
    setUnitPriceHt(String(p.unitPriceHt));
    setTvaRate(p.tvaRate);
    setUnit(p.unit);
    setDescription(p.description);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      clientId,
      sku: sku.trim(),
      name: name.trim(),
      category: category.trim(),
      type,
      unitPriceHt: Number(unitPriceHt) || 0,
      tvaRate: Number(tvaRate) || 0,
      unit: unit.trim() || 'Unité',
      description: description.trim(),
      active: true,
    };
    if (editing) {
      updateCatalogProduct(editing.id, payload);
    } else {
      createCatalogProduct(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            Produits & Services
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Catalogue des articles et prestations avec tarifs HT et taux de TVA configurables.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
        >
          <Plus className="h-4 w-4" />
          <span>Nouvel article / service</span>
        </button>
      </div>

      <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher référence SKU, désignation, catégorie..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
        >
          <option value="all">Toutes catégories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] uppercase text-[#64748B]">
                <th className="px-4 py-3 text-start">Réf.</th>
                <th className="px-4 py-3 text-start">Désignation</th>
                <th className="px-4 py-3 text-start">Catégorie</th>
                <th className="px-4 py-3 text-start">Type</th>
                <th className="px-4 py-3 text-end">Prix HT</th>
                <th className="px-4 py-3 text-end">TVA</th>
                <th className="px-4 py-3 text-end">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myProducts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-semibold text-[#172554]">{p.sku}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{p.name}</p>
                    <p className="text-[11px] text-[#64748B] truncate max-w-xs">{p.description}</p>
                  </td>
                  <td className="px-4 py-3 text-[#475569]">{p.category}</td>
                  <td className="px-4 py-3">
                    <Badge variant={p.type === 'product' ? 'primary' : 'violet'}>
                      {p.type === 'product' ? 'Produit' : 'Service'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end font-semibold tabular-nums">
                    {formatTND(p.unitPriceHt, language)} / {p.unit}
                  </td>
                  <td className="px-4 py-3 text-end tabular-nums">{p.tvaRate}%</td>
                  <td className="px-4 py-3 text-end">
                    <button
                      onClick={() => openEdit(p)}
                      className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#3B82F6]"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {myProducts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-[#64748B]">
                    Aucun produit ou service enregistré.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Modifier ${editing.name}` : 'Nouvel article / service'}
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Désignation *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Référence SKU</label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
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
              <label className="block font-semibold text-[#0F172A] mb-1">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as 'product' | 'service')}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              >
                <option value="product">Produit</option>
                <option value="service">Service</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Prix unitaire HT (TND)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                required
                value={unitPriceHt}
                onChange={(e) => setUnitPriceHt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#0F172A] mb-1">Taux TVA (%) & Unité</label>
              <div className="flex gap-2">
                <select
                  value={tvaRate}
                  onChange={(e) => setTvaRate(Number(e.target.value))}
                  className="w-24 rounded-xl border border-slate-200 bg-[#F8FAFC] px-2 py-2"
                >
                  {settings.availableVatRates.map((r) => (
                    <option key={r} value={r}>
                      {r}%
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="Unité / Heure"
                  className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#0F172A] mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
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

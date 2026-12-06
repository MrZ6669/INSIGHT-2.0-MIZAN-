import React, { useState } from 'react';
import { formatPhoneInput, phoneError } from '../../utils/validation';
import { KeyRound, Mail, Phone, ShieldCheck, User, Briefcase, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Modal } from '../ui/Modal';

interface UserProfileModalProps {
  open: boolean;
  onClose: () => void;
}

const AVATAR_COLORS = ['#172554', '#2563EB', '#7C3AED', '#059669', '#D97706', '#DC2626'];

const UserProfileModalContent: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { currentUser, updateMyProfile, changePassword, addToast } = useApp();

  const [tab, setTab] = useState<'profile' | 'security'>('profile');
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [jobTitle, setJobTitle] = useState(currentUser?.jobTitle || '');
  const [avatarColor, setAvatarColor] = useState(currentUser?.avatarColor || '#172554');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  if (!currentUser) return null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      addToast({ type: 'error', title: 'Nom et e-mail obligatoires' });
      return;
    }
    updateMyProfile({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      jobTitle: jobTitle.trim(),
      avatarColor,
    });
    onClose();
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      addToast({ type: 'error', title: 'Veuillez remplir tous les champs mot de passe' });
      return;
    }
    if (newPassword.length < 10) {
      addToast({ type: 'error', title: 'Mot de passe trop court (min. 10 caractères)' });
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast({ type: 'error', title: 'Les nouveaux mots de passe ne correspondent pas' });
      return;
    }
    const ok = await changePassword(currentPassword, newPassword);
    if (ok) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onClose();
    }
  };

  const initials =
    name
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || currentUser.initials;

  return (
    <>
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
        <div
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-sm"
          style={{ backgroundColor: avatarColor }}
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#0F172A]">{currentUser.name}</p>
          <p className="truncate text-xs text-[#64748B]">{currentUser.email}</p>
          <p className="mt-0.5 text-[11px] font-medium text-[#3B82F6]">
            {currentUser.role === 'admin'
              ? 'Administrateur Plateforme'
              : currentUser.role === 'accountant'
              ? 'Expert-Comptable'
              : `Client • ${currentUser.companyName || ''}`}
          </p>
        </div>
      </div>

      <div className="mb-4 flex gap-1.5 rounded-xl bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all ${
            tab === 'profile' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          Informations personnelles
        </button>
        <button
          type="button"
          onClick={() => setTab('security')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-all ${
            tab === 'security' ? 'bg-white text-[#172554] shadow-sm' : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" />
          Mot de passe & sécurité
        </button>
      </div>

      {tab === 'profile' ? (
        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#0F172A]">Couleur de l'avatar</label>
            <div className="flex items-center gap-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setAvatarColor(c)}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg text-white transition-transform ${
                    avatarColor === c ? 'scale-110 ring-2 ring-[#3B82F6] ring-offset-2' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                >
                  {avatarColor === c && <CheckCircle2 className="h-3.5 w-3.5" />}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">Nom complet</label>
              <div className="relative">
                <User className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pe-3 ps-8 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">Fonction</label>
              <div className="relative">
                <Briefcase className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Ex: Expert-Comptable, Gérant..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pe-3 ps-8 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">Adresse e-mail</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pe-3 ps-8 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0F172A]">Téléphone</label>
              <div className="relative">
                <Phone className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                  inputMode="numeric"
                  placeholder="+216 XX XXX XXX"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pe-3 ps-8 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
                />
                {phoneError(phone, false) && <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{phoneError(phone, false)}</p>}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
            >
              Enregistrer les modifications
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSavePassword} className="space-y-3.5">
          <div className="flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50/70 p-2.5 text-[11px] text-[#172554]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" />
            <span>
              Le serveur vérifie votre mot de passe actuel ; seule une empreinte chiffrée du nouveau est conservée dans la base de données.
            </span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">Mot de passe actuel</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">Nouveau mot de passe</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min. 10 caractères"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0F172A]">Confirmer le nouveau mot de passe</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
            >
              Mettre à jour le mot de passe
            </button>
          </div>
        </form>
      )}
    </>
  );
};

export const UserProfileModal: React.FC<UserProfileModalProps> = ({ open, onClose }) => {
  const { currentUser } = useApp();
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mon Profil & Sécurité"
      subtitle="Gérez vos informations personnelles et votre mot de passe MIZAN AI"
      maxWidthClass="max-w-lg"
    >
      {open && currentUser && (
        <UserProfileModalContent key={currentUser.id} onClose={onClose} />
      )}
    </Modal>
  );
};

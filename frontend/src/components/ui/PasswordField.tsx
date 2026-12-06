import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import { generatePassword, passwordStrength } from '../../utils/validation';

/** Password input used wherever an account is created or reset: show/hide, "Générer" and a strength bar.
 *  The rules are checked again by the server (10+ characters, a letter and a digit). */
export const PasswordField: React.FC<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  error?: string;
  hint?: string;
}> = ({ label, value, onChange, required, placeholder, error, hint }) => {
  const [show, setShow] = useState(false);
  const strength = passwordStrength(value);
  return (
    <div>
      <label className="mb-1 flex items-center gap-1 font-semibold text-[#0F172A]">
        <KeyRound className="h-3.5 w-3.5 text-[#3B82F6]" /> {label}
      </label>
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <input
            type={show ? 'text' : 'password'}
            value={value}
            required={required}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder ?? '10 caractères, lettre + chiffre'}
            maxLength={128}
            autoComplete="new-password"
            aria-invalid={Boolean(error)}
            className={`w-full rounded-xl border bg-[#F8FAFC] px-3 py-2 pe-9 font-mono text-[#0F172A] focus:bg-white focus:outline-none ${
              error ? 'border-[#DC2626]/60' : 'border-slate-200 focus:border-[#3B82F6]'
            }`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            onChange(generatePassword());
            setShow(true);
          }}
          title="Générer un mot de passe fort"
          className="shrink-0 rounded-xl border border-slate-200 px-2.5 font-semibold text-[#172554] hover:bg-slate-50"
        >
          Générer
        </button>
      </div>
      {value && (
        <div className="mt-1.5 flex gap-1" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`h-1 flex-1 rounded-full ${
                i < strength ? (strength >= 3 ? 'bg-[#16A34A]' : 'bg-amber-400') : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      )}
      {error ? (
        <p className="mt-1 text-[11px] font-medium text-[#DC2626]">{error}</p>
      ) : (
        hint && <p className="mt-1 text-[11px] text-[#64748B]">{hint}</p>
      )}
    </div>
  );
};

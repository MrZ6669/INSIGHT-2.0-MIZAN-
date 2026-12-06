// Same rules as app/security/inputs.py, only to show errors before sending. The server is the judge.
// Each function returns an error message, or '' when the value is fine.

const CONTROL = /[\x00-\x1f\x7f]/;

export const phoneError = (v: string, required = true): string => {
  const compact = v.replace(/[\s.-]/g, '');
  if (!compact || compact === '+216') return required ? 'Téléphone requis : +216 suivi de 8 chiffres' : '';
  return /^\+216\d{8}$/.test(compact) ? '' : 'Téléphone : +216 suivi de exactement 8 chiffres';
};

/** Keeps "+216 " and at most 8 digits while typing; anything else is dropped. */
export const formatPhoneInput = (v: string): string => {
  const digits = v.replace(/^\s*\+216/, '').replace(/\D/g, '').slice(0, 8);
  const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 8)].filter(Boolean);
  return `+216 ${parts.join(' ')}`;
};

export const emailError = (v: string, required = true): string => {
  const s = v.trim();
  if (!s) return required ? 'E-mail requis' : '';
  return s.length <= 180 && !s.includes('..') && /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(s)
    ? ''
    : 'Adresse e-mail invalide';
};

export const personNameError = (v: string, required = true): string => {
  const s = v.trim().replace(/\s+/g, ' ');
  if (!s) return required ? 'Nom requis' : '';
  if (CONTROL.test(s) || s.length < 2 || s.length > 150) return 'Nom : 2 à 150 caractères';
  return /^[\p{L} .'’-]+$/u.test(s) && (s.match(/\p{L}/gu) || []).length >= 2
    ? ''
    : 'Nom : lettres, espaces, apostrophe ou tiret uniquement';
};

export const companyNameError = (v: string): string => {
  const s = v.trim().replace(/\s+/g, ' ');
  if (!s) return 'Raison sociale requise';
  if (CONTROL.test(s) || s.length < 2 || s.length > 255) return 'Raison sociale : 2 à 255 caractères';
  return /^[\p{L}\p{N} .'’&,()/+-]+$/u.test(s) ? '' : "Raison sociale : lettres, chiffres et . , ' - & ( ) / uniquement";
};

export const usernameError = (v: string): string =>
  /^[a-z0-9][a-z0-9._-]{2,63}$/.test(v.trim().toLowerCase())
    ? ''
    : 'Identifiant : 3 à 64 caractères a-z, 0-9, . _ -';

export const passwordError = (v: string, username = ''): string => {
  if (v.length < 10 || v.length > 128 || !/[A-Za-z]/.test(v) || !/\d/.test(v))
    return 'Mot de passe : 10 caractères minimum, avec au moins une lettre et un chiffre';
  if (username && v.toLowerCase().includes(username.toLowerCase())) return "Le mot de passe ne doit pas contenir l'identifiant";
  return '';
};

/** 0 to 4, for a strength bar. */
export const passwordStrength = (v: string): number =>
  [v.length >= 10, /[a-z]/.test(v) && /[A-Z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v) || v.length >= 16].filter(Boolean)
    .length;

/** A random password that meets the rules (shown once to the admin). */
export const generatePassword = (): string => {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  const p = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  return /\d/.test(p) && /[A-Za-z]/.test(p) ? p : generatePassword();
};

// Language of the UI: fr, ar (right-to-left) or en. The choice is saved on the user profile when signed
// in, and in localStorage before sign-in. Components call useI18n() and read labels from `t`.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Globe } from 'lucide-react'
import { ar } from './ar.js'
import { en } from './en.js'
import { fr } from './fr.js'

export const DICTS = { fr, ar, en }
export const LANGS = ['fr', 'ar', 'en']
const KEY = 'mizan.lang'

// Replace {name} placeholders: fmt('Bonjour, {name}', { name: 'Sami' }).
export const fmt = (s, vars = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`))

const initial = () => {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null
  return LANGS.includes(saved) ? saved : 'fr'
}

const I18nContext = createContext({ lang: 'fr', t: fr, dir: 'ltr', setLang: () => {}, locale: 'fr-FR' })

export function I18nProvider({ children, onChange }) {
  const [lang, setLangState] = useState(initial)
  // save = false when syncing from the profile that was just loaded (nothing to write back).
  const setLang = useCallback((l, save = true) => {
    if (!LANGS.includes(l)) return
    setLangState(l)
    localStorage.setItem(KEY, l)
    if (save) onChange?.(l)
  }, [onChange])
  const dir = lang === 'ar' ? 'rtl' : 'ltr'
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])
  const value = useMemo(() => ({
    lang, dir, t: DICTS[lang], setLang, locale: { fr: 'fr-FR', ar: 'ar-TN', en: 'en-GB' }[lang],
  }), [lang, dir, setLang])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = () => useContext(I18nContext)

export function LanguageSwitcher({ className = '' }) {
  const { lang, setLang, t } = useI18n()
  return (
    <label className={`flex items-center gap-1 text-sm ${className}`}>
      <span className="sr-only">{t.common.language}</span>
      <Globe className="h-4 w-4 text-slate-500" aria-hidden="true" />
      <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t.common.language}
        className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm shadow-card focus:border-brand focus:outline-none">
        {LANGS.map((l) => <option key={l} value={l}>{DICTS[l].langName}</option>)}
      </select>
    </label>
  )
}

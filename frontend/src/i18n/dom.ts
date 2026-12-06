// Screen translator: the pages are written in French; in English or Arabic every visible French text
// (text, placeholder, title, aria-label) is replaced from the dictionaries, and restored when going back to French.
// Data typed by people (names, notes) is never in the dictionaries, so it stays as written.
import type { Language } from '../types';
import { DICT1 } from './dict1';
import { DICT2 } from './dict2';
import { DICT3 } from './dict3';

const DICT: Record<string, [string, string]> = { ...DICT1, ...DICT2, ...DICT3 };
const norm = (s: string) => s.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
const KEYS: Record<string, [string, string]> = Object.fromEntries(Object.entries(DICT).map(([k, v]) => [norm(k), v]));

type Rule = [RegExp, (m: RegExpMatchArray) => string, (m: RegExpMatchArray) => string];
const RULES: Rule[] = [
  [/^(\d+) j de retard$/, (m) => `${m[1]} days late`, (m) => `متأخر ${m[1]} يوما`],
  [/^(\d+) % prêt$/, (m) => `${m[1]}% ready`, (m) => `جاهز بنسبة ${m[1]}%`],
  [/^(\d+) à risque · (\d+) suivies$/, (m) => `${m[1]} at risk · ${m[2]} tracked`, (m) => `${m[1]} في خطر · ${m[2]} متابعة`],
  [/^(\d+) alerte\(s\) ouverte\(s\) \/ (\d+)$/, (m) => `${m[1]} open alert(s) / ${m[2]}`, (m) => `${m[1]} تنبيه مفتوح / ${m[2]}`],
  [/^(\d+)\/(\d+) client\(s\) sur El Fatoora$/, (m) => `${m[1]}/${m[2]} client(s) on El Fatoora`, (m) => `${m[1]}/${m[2]} حريف في منظومة الفاتورة`],
  [/^(\d+) point\(s\) à traiter$/, (m) => `${m[1]} item(s) to handle`, (m) => `${m[1]} نقطة للمعالجة`],
  [/^(\d+)\/(\d+) validés$/, (m) => `${m[1]}/${m[2]} validated`, (m) => `${m[1]}/${m[2]} معتمدة`],
  [/^échue le (\S+) · (.+)$/, (m) => `due ${m[1]} · ${m[2]}`, (m) => `حل أجلها في ${m[1]} · ${m[2]}`],
  [/^Échéance (\S+)$/, (m) => `Due ${m[1]}`, (m) => `الأجل ${m[1]}`],
  [/^Échéance$/, () => 'Due', () => 'الأجل'],
  [/^Bonjour (.*)$/, (m) => `Hello ${m[1]}`, (m) => `مرحبا ${m[1]}`],
  [/^Page (\d+) sur (\d+) \((\d+) événements\)$/, (m) => `Page ${m[1]} of ${m[2]} (${m[3]} events)`, (m) => `الصفحة ${m[1]} من ${m[2]} (${m[3]} حدث)`],
  [/^(\d+) \/ (\d+) événements ·$/, (m) => `${m[1]} / ${m[2]} events ·`, (m) => `${m[1]} / ${m[2]} حدث ·`],
  [/^Demandes concernées \((\d+)\)$/, (m) => `Requests concerned (${m[1]})`, (m) => `الطلبات المعنية (${m[1]})`],
  [/^Historique des validations \((\d+)\)$/, (m) => `Approval history (${m[1]})`, (m) => `سجل المصادقات (${m[1]})`],
  [/^Factures de vente \((\d+)\)$/, (m) => `Sales invoices (${m[1]})`, (m) => `فواتير البيع (${m[1]})`],
  [/^Dossier Juridique \((\d+)\/(\d+)\)$/, (m) => `Legal file (${m[1]}/${m[2]})`, (m) => `الملف القانوني (${m[1]}/${m[2]})`],
  [/^Arborescence GED \((\d+) dossiers\)$/, (m) => `Folder tree (${m[1]} folders)`, (m) => `شجرة الملفات (${m[1]} ملفات)`],
  [/^(\d+) pièce\(s\) reçue\(s\) sur la période$/, (m) => `${m[1]} document(s) received this period`, (m) => `${m[1]} وثيقة مستلمة في الفترة`],
  [/^(\d+) document\(s\) déposé\(s\)$/, (m) => `${m[1]} document(s) uploaded`, (m) => `${m[1]} وثيقة مودعة`],
  [/^Risque de trésorerie négative en (.+)$/, (m) => `Risk of negative cash in ${m[1]}`, (m) => `خطر سيولة سلبية في ${m[1]}`],
  [/^Où : (.+)$/, (m) => `Where: ${part(m[1], 0)}`, (m) => `أين: ${part(m[1], 1)}`],
  [/^manque : (.+)$/, (m) => `missing: ${part(m[1], 0)}`, (m) => `ينقص: ${part(m[1], 1)}`],
  [/^EN RETARD : mois (\S+) non déclaré \(étape (\d)\/7\)(.*)$/, (m) => `LATE: ${m[1]} not filed (step ${m[2]}/7)${m[3] ? ' · ' + seg(m[3].replace(/^ · /, ''), 0) : ''}`, (m) => `متأخر: شهر ${m[1]} غير مصرح به (المرحلة ${m[2]}/7)${m[3] ? ' · ' + seg(m[3].replace(/^ · /, ''), 1) : ''}`],
  [/^(\d+) facture\(s\) de vente et (\d+) facture\(s\) d'achat lues par l'agent sur (\S+) → (\S+) \((\d+) mois avec ventes\)$/,
    (m) => `${m[1]} sales and ${m[2]} purchase invoice(s) read by the agent from ${m[3]} to ${m[4]} (${m[5]} month(s) with sales)`,
    (m) => `${m[1]} فاتورة بيع و${m[2]} فاتورة شراء قرأها الوكيل من ${m[3]} إلى ${m[4]} (${m[5]} شهر بمبيعات)`],
  [/^Encaissements moyens : (.+) TND\/mois · décaissements moyens : (.+) TND\/mois$/,
    (m) => `Average inflows: ${m[1]} TND/month · average outflows: ${m[2]} TND/month`,
    (m) => `متوسط المداخيل: ${m[1]} د.ت/شهر · متوسط المصاريف: ${m[2]} د.ت/شهر`],
  [/^(\d+) facture\(s\) client ouverte\(s\) pour (.+) TND, dont (\d+) échue\(s\) \((.+) TND\), comptée\(s\) à 60 %$/,
    (m) => `${m[1]} open customer invoice(s) for ${m[2]} TND, of which ${m[3]} overdue (${m[4]} TND), counted at 60%`,
    (m) => `${m[1]} فاتورة حريف مفتوحة بقيمة ${m[2]} د.ت، منها ${m[3]} حل أجلها (${m[4]} د.ت) تحتسب بنسبة 60%`],
  [/^Fourchette : ± 1 écart-type des soldes mensuels passés \((.+) TND\)$/,
    (m) => `Range: ± 1 standard deviation of past monthly balances (${m[1]} TND)`,
    (m) => `المجال: ± انحراف معياري واحد للأرصدة الشهرية السابقة (${m[1]} د.ت)`],
  [/^Tendance linéaire des 6 derniers mois clos/,
    () => 'Linear trend of the last 6 closed months (invoices read by the agent) + open customer invoices (90% if not yet due, 60% if late). Range: ± 1 standard deviation of past flows.',
    () => 'اتجاه خطي لآخر 6 أشهر مغلقة (فواتير قرأها الوكيل) + فواتير الحرفاء المفتوحة (90% إن لم يحل أجلها، 60% إن تأخرت). المجال: ± انحراف معياري واحد للتدفقات السابقة.'],
  [/^(\d+) alerte\(s\) critique\(s\) ouverte\(s\)$/, (m) => `${m[1]} open critical alert(s)`, (m) => `${m[1]} تنبيه حرج مفتوح`],
  [/^étape (\d)\/7 du mois (\S+)$/, (m) => `step ${m[1]}/7 of ${m[2]}`, (m) => `المرحلة ${m[1]}/7 لشهر ${m[2]}`],
];

function part(s: string, i: 0 | 1): string {
  return s.split(/, | · /).map((x) => KEYS[norm(x)]?.[i] ?? x).join(', ');
}

function seg(s: string, i: 0 | 1): string {
  return s.split(' · ').map((x) => one(x, i) ?? x).join(' · ');
}

function one(text: string, i: 0 | 1): string | null {
  const k = norm(text);
  if (!k) return null;
  const hit = KEYS[k];
  if (hit) return hit[i];
  for (const [re, en, ar] of RULES) {
    const m = k.match(re);
    if (m) return (i === 0 ? en : ar)(m);
  }
  return null;
}

/** Whole string: exact phrase, a rule, or " · "-separated parts that are all known. */
export function translateText(text: string, lang: Language): string | null {
  if (lang === 'fr') return null;
  const i = lang === 'en' ? 0 : 1;
  const direct = one(text, i);
  if (direct !== null) {
    const lead = text.match(/^\s*/)?.[0] ?? '';
    const tail = text.match(/\s*$/)?.[0] ?? '';
    return lead + direct + tail;
  }
  if (text.includes(' · ')) {
    const parts = text.split(' · ');
    const out = parts.map((p) => (p.trim() === '' ? p : one(p, i)));
    if (out.every((x) => x !== null)) return out.join(' · ');
  }
  return null;
}

const ATTRS = ['placeholder', 'title', 'aria-label'] as const;
const origText = new WeakMap<Text, string>();
const written = new WeakMap<Text, string>();
const origAttr = new WeakMap<Element, Record<string, string>>();
const SKIP = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA']);

function doText(n: Text, lang: Language) {
  const p = n.parentElement;
  if (!p || SKIP.has(p.tagName) || p.closest('[data-no-translate]')) return;
  const cur = n.data;
  if (written.get(n) !== cur) origText.set(n, cur); // React (or a person) wrote new French
  const fr = origText.get(n) ?? cur;
  const out = lang === 'fr' ? fr : translateText(fr, lang) ?? fr;
  if (out !== cur) n.data = out;
  written.set(n, out);
}

function doAttrs(el: Element, lang: Language) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v === null) continue;
    const store = origAttr.get(el) ?? {};
    const prev = store[`w:${a}`];
    if (prev !== v) store[a] = v;
    const fr = store[a] ?? v;
    const out = lang === 'fr' ? fr : translateText(fr, lang) ?? fr;
    if (out !== v) el.setAttribute(a, out);
    store[`w:${a}`] = out;
    origAttr.set(el, store);
  }
}

function walk(root: Node, lang: Language) {
  if (root.nodeType === Node.TEXT_NODE) return doText(root as Text, lang);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  doAttrs(root as Element, lang);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n: Node | null = w.nextNode();
  while (n) {
    if (n.nodeType === Node.TEXT_NODE) doText(n as Text, lang);
    else doAttrs(n as Element, lang);
    n = w.nextNode();
  }
}

let observer: MutationObserver | null = null;

/** Apply a language to the whole page and keep it applied while React renders. */
export function applyDomLanguage(lang: Language) {
  observer?.disconnect();
  walk(document.body, lang);
  observer = new MutationObserver((muts) => {
    observer?.disconnect();
    for (const m of muts) {
      if (m.type === 'characterData') walk(m.target, lang);
      else if (m.type === 'attributes') doAttrs(m.target as Element, lang);
      else m.addedNodes.forEach((n) => walk(n, lang));
    }
    observer?.observe(document.body, OPTS);
  });
  observer.observe(document.body, OPTS);
}

const OPTS: MutationObserverInit = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] };

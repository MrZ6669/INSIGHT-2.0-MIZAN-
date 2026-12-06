import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Send, Sparkles, X } from 'lucide-react';
import { AI_AGENTS } from '../../data/constants';
import { api } from '../../api';
import { useApp } from '../../context/AppContext';
import { AgentBadge } from '../ui/AgentBadge';

interface AICopilotDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const AICopilotDrawer: React.FC<AICopilotDrawerProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { language, kpis, currentUser } = useApp();
  const [prompt, setPrompt] = useState('');
  const [log, setLog] = useState<{ who: 'me' | 'bot'; text: string; sources?: string[] }[]>([]);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  // Real numbers from the server; the Copilot itself answers through POST /api/copilot (role-checked there).
  const role = currentUser?.role ?? 'accountant';
  const contextual = {
    agent: 'assistant' as const,
    title: language === 'en' ? 'Today' : language === 'ar' ? 'اليوم' : 'Aujourd’hui',
    summary:
      role === 'accountant'
        ? `${kpis.pendingValidations} · ${language === 'en' ? 'to approve' : language === 'ar' ? 'للمصادقة' : 'à valider'} — ${kpis.anomaliesDetected} · ${language === 'en' ? 'open alerts' : language === 'ar' ? 'تنبيهات مفتوحة' : 'alertes ouvertes'}`
        : language === 'en' ? 'Ask about your file, your documents or a deadline.' : language === 'ar' ? 'اسأل عن ملفك أو وثائقك أو موعد.' : 'Posez une question sur votre dossier, vos documents ou une échéance.',
    actions: role === 'accountant'
      ? [{ label: language === 'en' ? 'Approval center' : language === 'ar' ? 'مركز المصادقة' : 'Centre de validation', route: '/validation' }]
      : [],
  };
  const ROUTE_MAP: Record<string, string> = {
    '/a-valider': '/validation', '/dossiers-clients': '/client-files', '/calendrier': '/calendar', '/journal': '/activity-logs',
    '/notes-internes': '/anomalies', '/facturation-electronique': '/client-files', '/mes-documents': '/client/documents',
    '/documents-demandes': '/client/missing-documents', '/messages': '/client/messages', '/suivi': '/client/tracking',
    '/nouvelle-demande': role === 'client' ? '/client/new-request' : '/requests',
  };

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    const message = prompt.trim();
    if (!message || busy) return;
    setLog((l) => [...l, { who: 'me', text: message }]);
    setPrompt('');
    setBusy(true);
    api('/copilot', { method: 'POST', body: { message, lang: language } })
      .then((r: { answer: string; sources?: { title: string }[]; navigate?: string }) => {
        setLog((l) => [...l, { who: 'bot', text: r.answer, sources: r.sources?.map((x) => x.title) }]);
        if (r.navigate) {
          const target = r.navigate.startsWith('/dossiers/') ? (role === 'client' ? '/client/requests' : '/requests') : ROUTE_MAP[r.navigate] ?? r.navigate;
          navigate(target);
        }
      })
      .catch((err: Error) => setLog((l) => [...l, { who: 'bot', text: err.message }]))
      .finally(() => setBusy(false));
  };

  return (
    <div className="fixed bottom-5 end-5 z-40 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden animate-fade-slide-up">
      <div className="flex items-center justify-between bg-[#172554] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#93C5FD]" />
          <span className="text-sm font-semibold">MIZAN Copilot</span>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-4 space-y-3.5 max-h-[65vh] overflow-y-auto">
        <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 space-y-2">
          <AgentBadge agentId={contextual.agent} lang={language} />
          <p className="text-xs font-semibold text-[#0F172A]">{contextual.title}</p>
          <p className="text-xs text-[#64748B] leading-relaxed">{contextual.summary}</p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {contextual.actions.map((act, i) => (
              <button
                key={i}
                onClick={() => {
                  if (act.route) navigate(act.route);
                  onClose();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-[#172554] hover:border-[#3B82F6] hover:text-[#3B82F6] transition-colors"
              >
                <span>{act.label}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            ))}
          </div>
        </div>

        {/* Active Agents Strip */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
            Agents spécialisés actifs
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {Object.values(AI_AGENTS).map((ag) => (
              <div
                key={ag.id}
                className="rounded-lg border border-slate-200/70 px-2.5 py-1.5 bg-white"
              >
                <p className="text-[11px] font-semibold text-[#0F172A] truncate">{ag.name}</p>
                <p className="text-[10px] text-[#64748B] truncate">
                  {language === 'en' ? ag.roleEn : language === 'ar' ? ag.roleAr : ag.roleFr}
                </p>
              </div>
            ))}
          </div>
        </div>

        {log.map((m, i) => (
          <div key={i} dir="auto"
            className={`rounded-xl p-3 text-xs leading-relaxed whitespace-pre-wrap ${m.who === 'me' ? 'ms-8 bg-[#172554] text-white' : 'me-8 border border-[#7C3AED]/20 bg-[#7C3AED]/5 text-[#0F172A]'}`}>
            {m.text}
            {m.sources && m.sources.length > 0 && <p className="mt-1 text-[10px] text-[#64748B]">{m.sources.join(' · ')}</p>}
          </div>
        ))}
        {busy && <p className="text-xs text-[#64748B]">…</p>}
      </div>

      <form onSubmit={handleAsk} className="border-t border-slate-100 p-3 flex items-center gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          dir="auto"
          placeholder={language === 'en' ? 'Ask a question…' : language === 'ar' ? 'اطرح سؤالا…' : 'Posez votre question…'}
          className="flex-1 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] focus:border-[#3B82F6] focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#172554] p-2 text-white hover:bg-[#1E3A8A] transition-colors"
          aria-label="Envoyer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
};

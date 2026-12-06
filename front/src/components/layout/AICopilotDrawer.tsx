import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Send, Sparkles, X } from 'lucide-react';
import { AI_AGENTS, AI_COPILOT_SUGGESTIONS } from '../../data/mockData';
import { useApp } from '../../context/AppContext';
import { AgentBadge } from '../ui/AgentBadge';

interface AICopilotDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const AICopilotDrawer: React.FC<AICopilotDrawerProps> = ({ open, onClose }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { language, kpis } = useApp();
  const [prompt, setPrompt] = useState('');
  const [reply, setReply] = useState<string | null>(null);

  if (!open) return null;

  const contextual =
    AI_COPILOT_SUGGESTIONS[location.pathname] || AI_COPILOT_SUGGESTIONS['/'];

  const handleAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const q = prompt.toLowerCase();
    if (q.includes('tva') || q.includes('vat')) {
      setReply(
        'Document Agent : 1 alerte TVA en cours sur PDL-2026-1193 (Papeterie du Lac, 13,88% détecté au lieu de 19%). La déclaration mensuelle de Carthage Distribution (14 820,000 TND) est prête au Centre de validation.'
      );
    } else if (q.includes('steg') || q.includes('rapproch')) {
      setReply(
        'Reconciliation Agent : La facture STEG de 450,000 TND est rapprochée (BIAT-VIR-884210). Tunisie Télécom (120,000 TND) et Sfax Plastique (1 250,000 TND) attendent votre confirmation.'
      );
    } else if (q.includes('doublon') || q.includes('anomal')) {
      setReply(
        `Detective Agent : ${kpis.anomaliesDetected} anomalies actives dont ANO-2026-012 (Doublon Carthage Équipements 4 106,500 TND) et ANO-2026-009 (Double prélèvement Tunisie Télécom 120,000 TND).`
      );
    } else {
      setReply(
        `Synthèse multi-agents : ${kpis.pendingValidations} actions attendent votre approbation humaine au Centre de validation. Aucune écriture sensible n’a été exécutée sans votre accord.`
      );
    }
    setPrompt('');
  };

  return (
    <div className="fixed bottom-5 end-5 z-40 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden animate-fade-slide-up">
      <div className="flex items-center justify-between bg-[#172554] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#93C5FD]" />
          <span className="text-sm font-semibold">ComptaFlow Agents</span>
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

        {reply && (
          <div className="rounded-xl border border-[#7C3AED]/20 bg-[#7C3AED]/5 p-3 text-xs text-[#0F172A] leading-relaxed">
            {reply}
          </div>
        )}
      </div>

      <form onSubmit={handleAsk} className="border-t border-slate-100 p-3 flex items-center gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ex: Résumer les alertes TVA ou STEG..."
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

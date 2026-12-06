import React from 'react';
import { FileScan, GitCompareArrows, MessageSquareText, ShieldAlert } from 'lucide-react';
import { AI_AGENTS } from '../../data/constants';
import type { AgentId } from '../../types';

interface AgentBadgeProps {
  agentId: AgentId;
  showRole?: boolean;
  lang?: 'fr' | 'en' | 'ar';
}

const AGENT_ICONS: Record<AgentId, React.ElementType> = {
  document: FileScan,
  reconciliation: GitCompareArrows,
  detective: ShieldAlert,
  assistant: MessageSquareText,
};

export const AgentBadge: React.FC<AgentBadgeProps> = ({
  agentId,
  showRole = false,
  lang = 'fr',
}) => {
  const agent = AI_AGENTS[agentId];
  const Icon = AGENT_ICONS[agentId];
  const role = lang === 'ar' ? agent.roleAr : lang === 'en' ? agent.roleEn : agent.roleFr;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${agent.bgColor} ${agent.color} ${agent.borderColor}`}
      title={role}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{agent.name}</span>
      {showRole && <span className="text-[11px] opacity-80">· {role}</span>}
    </span>
  );
};

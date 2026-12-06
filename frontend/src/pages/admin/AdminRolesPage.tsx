import React from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PERMISSION_LIST } from '../../data/constants';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import type { UserRole } from '../../types';

export const AdminRolesPage: React.FC = () => {
  const { t, language, rolePermissions, toggleRolePermission, resetRolePermissions } = useApp();

  const roles: { key: UserRole; label: string; badgeVariant: 'violet' | 'primary' | 'neutral' }[] = [
    { key: 'admin', label: 'Admin', badgeVariant: 'violet' },
    { key: 'accountant', label: 'Comptable', badgeVariant: 'primary' },
    { key: 'client', label: 'Client', badgeVariant: 'neutral' },
  ];

  const getLabel = (item: (typeof PERMISSION_LIST)[number]) => {
    if (language === 'ar') return item.labelAr;
    if (language === 'en') return item.labelEn;
    return item.labelFr;
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
            {t.adminPages.rolesTitle}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">{t.adminPages.rolesSubtitle}</p>
        </div>

        <button
          onClick={resetRolePermissions}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] shadow-sm transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Réinitialiser par défaut</span>
        </button>
      </div>

      {/* Summary Counts per Role */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {roles.map((r) => {
          const enabledCount = Object.values(rolePermissions[r.key]).filter(Boolean).length;
          return (
            <Card key={r.key} className="flex items-center justify-between">
              <div>
                <Badge variant={r.badgeVariant}>{r.label}</Badge>
                <p className="mt-2 text-xs text-[#64748B]">Permissions actives</p>
              </div>
              <p className="text-2xl font-semibold text-[#0F172A] tabular-nums">
                {enabledCount} / {PERMISSION_LIST.length}
              </p>
            </Card>
          );
        })}
      </div>

      {/* RBAC Matrix Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                <th className="px-5 py-3.5 text-start">Permission</th>
                <th className="px-5 py-3.5 text-start">Domaine</th>
                {roles.map((r) => (
                  <th key={r.key} className="px-5 py-3.5 text-center">
                    {r.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {PERMISSION_LIST.map((perm) => (
                <tr key={perm.key} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#3B82F6] shrink-0" />
                      <span className="font-semibold text-[#0F172A]">{getLabel(perm)}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="neutral">{perm.category}</Badge>
                  </td>
                  {roles.map((r) => {
                    const enabled = rolePermissions[r.key][perm.key];
                    return (
                      <td key={r.key} className="px-5 py-3.5 text-center">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`${r.label} — ${getLabel(perm)}`}
                          onClick={() => toggleRolePermission(r.key, perm.key)}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                            enabled ? 'bg-[#172554]' : 'bg-slate-200'
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                              enabled
                                ? 'translate-x-[18px] rtl:-translate-x-[18px]'
                                : 'translate-x-[3px] rtl:-translate-x-[3px]'
                            }`}
                          />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

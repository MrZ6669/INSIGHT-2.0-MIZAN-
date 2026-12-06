import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileScan,
  FolderOpen,
  GitCompareArrows,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BrandLogo } from '../ui/BrandLogo';

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) => {
  const { t, isRTL, kpis, currentUser, logout } = useApp();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: t.nav.overview, icon: LayoutDashboard, end: true },
    { to: '/ai-analysis', label: t.nav.aiAnalysis, icon: FileScan },
    { to: '/reconciliation', label: t.nav.reconciliation, icon: GitCompareArrows },
    {
      to: '/anomalies',
      label: t.nav.anomalies,
      icon: ShieldAlert,
      badge: kpis.anomaliesDetected > 0 ? kpis.anomaliesDetected : undefined,
      badgeTone: 'danger' as const,
    },
    { to: '/documents', label: t.nav.documents, icon: FolderOpen },
    { to: '/client-files', label: t.nav.clientFiles, icon: Briefcase },
    { to: '/calendar', label: t.nav.calendar, icon: CalendarDays },
    { to: '/requests', label: t.nav.requests, icon: Inbox },
    {
      to: '/validation',
      label: t.nav.validation,
      icon: CheckSquare,
      badge: kpis.pendingValidations > 0 ? kpis.pendingValidations : undefined,
      badgeTone: 'violet' as const,
    },
    { to: '/reports', label: t.nav.reports, icon: BarChart3 },
    { to: '/activity-logs', label: t.nav.activityLogs, icon: History },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-[#172554] text-white">
        {/* Top Logo + Collapse */}
        <div
          className={`flex h-16 items-center border-b border-white/10 px-4 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <BrandLogo collapsed={isCollapsed} light />
          {isMobile ? (
            <button
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            !isCollapsed && (
              <button
                onClick={() => setCollapsed(true)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                title={t.nav.collapseSidebar}
                aria-label={t.nav.collapseSidebar}
              >
                {isRTL ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </button>
            )
          )}
        </div>

        {isCollapsed && !isMobile && (
          <div className="flex justify-center py-2 border-b border-white/10">
            <button
              onClick={() => setCollapsed(false)}
              className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              title={t.nav.expandSidebar}
              aria-label={t.nav.expandSidebar}
            >
              {isRTL ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => isMobile && setMobileOpen(false)}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-all ${
                    isActive
                      ? 'bg-white/15 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  } ${isCollapsed ? 'justify-center px-2' : ''}`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                          item.badgeTone === 'danger'
                            ? 'bg-[#DC2626] text-white'
                            : 'bg-[#7C3AED] text-white'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Accountant Profile */}
        <div className="border-t border-white/10 p-3">
          {!isCollapsed ? (
            <div className="rounded-xl bg-white/5 p-2.5">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#7C3AED] text-xs font-semibold text-white ring-2 ring-white/20"
                  style={currentUser?.avatarColor ? { background: currentUser.avatarColor } : undefined}
                >
                  {currentUser?.initials || 'SB'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {currentUser?.name || 'Sarah Ben Ali'}
                  </p>
                  <p className="truncate text-[11px] text-slate-300">{t.nav.role}</p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/10 pt-2">
                <button
                  onClick={() => {
                    navigate('/settings');
                    if (isMobile) setMobileOpen(false);
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>{t.nav.settings}</span>
                </button>
                <button
                  onClick={handleLogout}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t.nav.logout}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#7C3AED] text-xs font-semibold text-white"
                style={currentUser?.avatarColor ? { background: currentUser.avatarColor } : undefined}
                title={currentUser?.name || 'Sarah Ben Ali'}
              >
                {currentUser?.initials || 'SB'}
              </div>
              <button
                onClick={handleLogout}
                className="rounded-lg p-2 text-rose-200 hover:bg-rose-500/20 hover:text-white transition-colors"
                title={t.nav.logout}
                aria-label={t.nav.logout}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        }`}
      >
        <div
          className={`fixed top-0 bottom-0 z-30 transition-all duration-200 ${
            isRTL ? 'right-0' : 'left-0'
          } ${collapsed ? 'w-[76px]' : 'w-[260px]'}`}
        >
          {renderContent(false)}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
};

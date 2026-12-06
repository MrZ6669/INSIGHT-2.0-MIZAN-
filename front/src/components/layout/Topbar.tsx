import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronRight,
  Globe,
  LogOut,
  Menu,
  Search,
  Settings,
  Sparkles,
  User,
  UserCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getHomeRouteForRole } from '../../utils/auth';
import { UserProfileModal } from '../auth/UserProfileModal';
import type { Language } from '../../types';

interface TopbarProps {
  onOpenMobileMenu: () => void;
  onOpenCopilot?: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ onOpenMobileMenu, onOpenCopilot }) => {
  const {
    t,
    language,
    setLanguage,
    currentUser,
    notifications,
    markAllNotificationsRead,
    markNotificationRead,
    documents,
    transactions,
    anomalies,
    validations,
    clientRequests,
    clientCompanies,
    platformUsers,
    accountants,
    logout,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const role = currentUser?.role || 'accountant';
  const homeRoute = getHomeRouteForRole(role);

  const visibleNotifications = useMemo(() => {
    if (role === 'accountant') return notifications;
    if (role === 'client') {
      const clientId = currentUser?.clientId;
      const companyName = currentUser?.companyName || '';
      return notifications
        .filter(
          (n) =>
            (n.route === '/documents' || n.route === '/requests') &&
            (n.clientId
              ? n.clientId === clientId
              : !companyName || n.title.includes(companyName) || n.description.includes(companyName))
        )
        .map((n) => ({
          ...n,
          route: n.route === '/documents' ? '/client/documents' : '/client/requests',
        }));
    }
    return notifications.map((n) => ({ ...n, route: '/admin/monitoring' }));
  }, [notifications, role, currentUser?.clientId, currentUser?.companyName]);

  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const routeLabels: Record<string, string> = {
    '/': t.nav.overview,
    '/ai-analysis': t.nav.aiAnalysis,
    '/reconciliation': t.nav.reconciliation,
    '/anomalies': t.nav.anomalies,
    '/documents': t.nav.documents,
    '/client-files': t.nav.clientFiles,
    '/calendar': t.nav.calendar,
    '/requests': t.nav.requests,
    '/validation': t.nav.validation,
    '/reports': t.nav.reports,
    '/activity-logs': t.nav.activityLogs,
    '/settings': t.nav.settings,
    '/admin': t.adminNav.overview,
    '/admin/users': t.adminNav.users,
    '/admin/accountants': t.adminNav.accountants,
    '/admin/clients': t.adminNav.clients,
    '/admin/roles': t.adminNav.roles,
    '/admin/monitoring': t.adminNav.monitoring,
    '/admin/settings': t.adminNav.settings,
    '/client': t.clientNav.overview,
    '/client/requests': t.clientNav.requests,
    '/client/new-request': t.clientNav.newRequest,
    '/client/documents': t.clientNav.documents,
    '/client/obligations': t.clientNav.obligations,
    '/client/missing-documents': t.clientNav.missingDocuments,
    '/client/tracking': t.clientNav.tracking,
    '/client/messages': t.clientNav.messages,
    '/client/profile': t.clientNav.profile,
    '/client/settings': t.clientNav.profile,
    '/client/invoicing': t.clientNav.invoicing,
    '/client/invoicing/invoices': 'Factures de vente',
    '/client/invoicing/new': 'Nouvelle facture',
    '/client/invoicing/quotes': 'Devis commerciaux',
    '/client/invoicing/delivery-notes': 'Bons de livraison',
    '/client/invoicing/credit-notes': 'Avoirs clients',
    '/client/invoicing/customers': 'Clients commerciaux',
    '/client/invoicing/suppliers': 'Fournisseurs commerciaux',
    '/client/invoicing/products': 'Produits & Services',
    '/client/invoicing/payments': 'Paiements & Recouvrement',
    '/client/invoicing/journal': 'Journal des ventes',
    '/client/invoicing/settings': 'Paramètres de facturation',
  };

  const currentTitle =
    routeLabels[location.pathname] ||
    (location.pathname.startsWith('/client/invoicing/edit/')
      ? 'Modifier facture'
      : t.nav.overview);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { label: string; sub: string; route: string; tag: string }[] = [];

    if (role === 'client') {
      const clientId = currentUser?.clientId || '';
      const companyName = currentUser?.companyName || '';
      documents
        .filter(
          (d) =>
            (d.clientId === clientId || d.client === companyName) &&
            d.clientVisible !== false &&
            (d.fileName.toLowerCase().includes(q) || d.summary.toLowerCase().includes(q))
        )
        .slice(0, 4)
        .forEach((d) =>
          results.push({
            label: d.fileName,
            sub: d.summary,
            route: '/client/documents',
            tag: t.clientNav.documents,
          })
        );
      clientRequests
        .filter(
          (r) =>
            (r.clientId === clientId || r.clientName === companyName) &&
            (r.subject.toLowerCase().includes(q) || r.originalMessage.toLowerCase().includes(q))
        )
        .slice(0, 4)
        .forEach((r) =>
          results.push({
            label: r.subject,
            sub: r.category,
            route: '/client/requests',
            tag: t.clientNav.requests,
          })
        );
      return results.slice(0, 8);
    }

    if (role === 'admin') {
      clientCompanies
        .filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.matriculeFiscal.toLowerCase().includes(q) ||
            c.sector.toLowerCase().includes(q)
        )
        .slice(0, 3)
        .forEach((c) =>
          results.push({
            label: c.name,
            sub: `${c.matriculeFiscal} · ${c.city}`,
            route: '/admin/clients',
            tag: t.adminNav.clients,
          })
        );
      platformUsers
        .filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((u) =>
          results.push({
            label: u.name,
            sub: `${u.email} · ${u.role}`,
            route: '/admin/users',
            tag: t.adminNav.users,
          })
        );
      accountants
        .filter((a) => a.name.toLowerCase().includes(q) || a.specialty.toLowerCase().includes(q))
        .slice(0, 2)
        .forEach((a) =>
          results.push({
            label: a.name,
            sub: a.title,
            route: '/admin/accountants',
            tag: t.adminNav.accountants,
          })
        );
      return results.slice(0, 8);
    }

    documents
      .filter((d) => d.fileName.toLowerCase().includes(q) || d.client.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((d) =>
        results.push({ label: d.fileName, sub: d.client, route: '/documents', tag: t.nav.documents })
      );

    transactions
      .filter(
        (tx) =>
          tx.description.toLowerCase().includes(q) ||
          tx.bankReference.toLowerCase().includes(q) ||
          tx.client.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((tx) =>
        results.push({
          label: `${tx.description} (${tx.amount.toFixed(0)} TND)`,
          sub: `${tx.bankReference} · ${tx.client}`,
          route: '/reconciliation',
          tag: t.nav.reconciliation,
        })
      );

    anomalies
      .filter(
        (a) =>
          a.id.toLowerCase().includes(q) ||
          a.supplier.toLowerCase().includes(q) ||
          a.type.toLowerCase().includes(q)
      )
      .slice(0, 2)
      .forEach((a) =>
        results.push({
          label: `${a.id} — ${a.type}`,
          sub: a.supplier,
          route: '/anomalies',
          tag: t.nav.anomalies,
        })
      );

    validations
      .filter(
        (v) =>
          v.pendingAction.toLowerCase().includes(q) || v.client.toLowerCase().includes(q)
      )
      .slice(0, 2)
      .forEach((v) =>
        results.push({
          label: v.pendingAction,
          sub: v.client,
          route: '/validation',
          tag: t.nav.validation,
        })
      );

    clientRequests
      .filter(
        (r) =>
          r.clientName.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q)
      )
      .slice(0, 2)
      .forEach((r) =>
        results.push({
          label: r.subject,
          sub: r.clientName,
          route: '/requests',
          tag: t.nav.requests,
        })
      );

    return results.slice(0, 8);
  }, [
    searchQuery,
    documents,
    transactions,
    anomalies,
    validations,
    clientRequests,
    t,
    role,
    currentUser?.clientId,
    currentUser?.companyName,
    clientCompanies,
    platformUsers,
    accountants,
  ]);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 backdrop-blur px-4 sm:px-6">
      {/* Left: Mobile menu + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav className="hidden sm:flex items-center gap-1.5 text-sm min-w-0" aria-label="Breadcrumb">
          <Link to={homeRoute} className="text-[#64748B] hover:text-[#172554] font-medium transition-colors">
            ComptaFlow AI
          </Link>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0 rtl:rotate-180" />
          <span className="font-semibold text-[#0F172A] truncate">{currentTitle}</span>
        </nav>
      </div>

      {/* Center: Global Search */}
      <div className="relative flex-1 max-w-md">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 start-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder={t.topbar.searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 ps-9 pe-3 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#3B82F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B82F6]/15 transition-all"
          />
        </div>

        {searchFocused && searchQuery.trim().length > 0 && (
          <div className="absolute top-full mt-2 w-full rounded-xl border border-slate-200 bg-white shadow-elevated overflow-hidden z-40">
            {searchResults.length === 0 ? (
              <div className="px-4 py-3 text-xs text-[#64748B]">{t.topbar.noResults}</div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {searchResults.map((res, idx) => (
                  <button
                    key={idx}
                    onMouseDown={() => {
                      navigate(res.route);
                      setSearchQuery('');
                    }}
                    className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-start hover:bg-slate-50 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0F172A]">{res.label}</p>
                      <p className="truncate text-[11px] text-[#64748B]">{res.sub}</p>
                    </div>
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                      {res.tag}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: AI Copilot, Language Selector, Notifications, Profile */}
      <div className="flex items-center gap-2">
        {onOpenCopilot && role === 'accountant' && (
          <button
            onClick={onOpenCopilot}
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-[#7C3AED]/25 bg-[#7C3AED]/8 px-3 py-1.5 text-xs font-semibold text-[#7C3AED] hover:bg-[#7C3AED]/15 transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t.topbar.aiAssistant}</span>
          </button>
        )}

        {/* Language Selector FR / EN / AR */}
        <div className="flex items-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-0.5">
          <Globe className="h-3.5 w-3.5 text-slate-400 mx-1.5 hidden sm:block" />
          {(['fr', 'en', 'ar'] as Language[]).map((lang) => (
            <button
              key={lang}
              onClick={() => setLanguage(lang)}
              className={`rounded-lg px-2 py-1 text-[11px] font-semibold uppercase transition-colors ${
                language === lang
                  ? 'bg-[#172554] text-white shadow-sm'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => {
              setNotifOpen(!notifOpen);
              setProfileOpen(false);
            }}
            className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-[#0F172A] transition-colors"
            aria-label={t.topbar.notifications}
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -end-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute end-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden z-40">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="text-sm font-semibold text-[#0F172A]">
                  {t.topbar.notifications}
                </span>
                <button
                  onClick={markAllNotificationsRead}
                  className="text-xs font-medium text-[#3B82F6] hover:underline"
                >
                  {t.topbar.markAllRead}
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {visibleNotifications.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-[#64748B]">{t.topbar.noResults}</div>
                ) : (
                  visibleNotifications.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        navigate(n.route);
                      }}
                      className={`w-full text-start px-4 py-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5 ${
                        !n.read ? 'bg-[#3B82F6]/[0.04]' : ''
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                          n.severity === 'danger'
                            ? 'bg-[#DC2626]'
                            : n.severity === 'warning'
                            ? 'bg-[#F59E0B]'
                            : n.severity === 'success'
                            ? 'bg-[#16A34A]'
                            : 'bg-[#3B82F6]'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#0F172A]">{n.title}</p>
                        <p className="text-[11px] text-[#64748B] mt-0.5">{n.description}</p>
                        <p className="text-[10px] text-slate-400 mt-1">{n.time}</p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Menu */}
        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen(!profileOpen);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 ps-1 pe-2.5 hover:bg-slate-50 transition-colors"
          >
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-semibold text-white"
              style={{ backgroundColor: currentUser?.avatarColor || '#172554' }}
            >
              {currentUser?.initials || 'SB'}
            </div>
            <span className="hidden xl:block text-xs font-semibold text-[#0F172A]">
              {currentUser?.name || 'Sarah Ben Ali'}
            </span>
          </button>

          {profileOpen && (
            <div className="absolute end-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-elevated z-40">
              <div className="px-3 py-2 border-b border-slate-100">
                <p className="text-xs font-semibold text-[#0F172A]">
                  {currentUser?.name || 'Sarah Ben Ali'}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {currentUser?.email || 'sarah.benali@comptaflow.tn'}
                </p>
              </div>
              {role === 'accountant' && (
                <button
                  onClick={() => {
                    setProfileOpen(false);
                    navigate('/validation');
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#7C3AED]" />
                  <span>{t.nav.validation}</span>
                </button>
              )}
              <button
                onClick={() => {
                  setProfileOpen(false);
                  setProfileModalOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
              >
                <User className="h-3.5 w-3.5 text-[#3B82F6]" />
                <span>Mon profil & sécurité</span>
              </button>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  navigate(
                    role === 'admin'
                      ? '/admin/settings'
                      : role === 'client'
                      ? '/client/profile'
                      : '/settings'
                  );
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-50"
              >
                <Settings className="h-3.5 w-3.5 text-[#64748B]" />
                <span>{role === 'client' ? t.clientNav.profile : t.nav.settings}</span>
              </button>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  logout();
                  navigate('/login');
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#DC2626] hover:bg-rose-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.nav.logout}</span>
              </button>
            </div>
          )}
        </div>
      </div>
      <UserProfileModal open={profileModalOpen} onClose={() => setProfileModalOpen(false)} />
    </header>
  );
};

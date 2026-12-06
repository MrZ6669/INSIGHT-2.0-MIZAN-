import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileCheck2,
  FileMinus2,
  FilePlus2,
  FolderOpen,
  GitBranch,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  Receipt,
  Settings,
  Truck,
  User,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getUserRoleLabel } from '../../utils/auth';
import { BrandLogo } from '../ui/BrandLogo';

interface ClientSidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (v: boolean) => void;
}

export const ClientSidebar: React.FC<ClientSidebarProps> = ({
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) => {
  const {
    t,
    language,
    isRTL,
    currentUser,
    clientCompanies,
    missingDocRequests,
    clientMessages,
    logout,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [invoicingOpen, setInvoicingOpen] = useState<boolean>(
    location.pathname.startsWith('/client/invoicing') || true
  );

  const clientId = currentUser?.clientId || 'comp-carthage';
  const company = clientCompanies.find((c) => c.id === clientId);
  const pendingMissingCount = missingDocRequests.filter(
    (m) => m.clientId === clientId && m.status === 'pending'
  ).length;
  const unreadMsgCount = clientMessages.filter(
    (m) => m.clientId === clientId && m.senderRole === 'accountant' && !m.read
  ).length;

  const navItems = [
    { to: '/client', label: t.clientNav.overview, icon: LayoutDashboard, end: true },
    { to: '/client/requests', label: t.clientNav.requests, icon: Inbox },
    { to: '/client/new-request', label: t.clientNav.newRequest, icon: FilePlus2 },
    { to: '/client/documents', label: t.clientNav.documents, icon: FolderOpen },
    { to: '/client/obligations', label: t.clientNav.obligations, icon: CalendarCheck },
    {
      to: '/client/missing-documents',
      label: t.clientNav.missingDocuments,
      icon: AlertCircle,
      badge: pendingMissingCount > 0 ? pendingMissingCount : undefined,
      badgeTone: 'warning' as const,
    },
    { to: '/client/tracking', label: t.clientNav.tracking, icon: GitBranch },
    {
      to: '/client/messages',
      label: t.clientNav.messages,
      icon: MessageSquare,
      badge: unreadMsgCount > 0 ? unreadMsgCount : undefined,
      badgeTone: 'primary' as const,
    },
    { to: '/client/profile', label: t.clientNav.profile, icon: User },
  ];

  const invoicingNavItems = [
    { to: '/client/invoicing', label: 'Vue Facturation', icon: Receipt, end: true },
    { to: '/client/invoicing/invoices', label: 'Factures de vente', icon: Receipt },
    { to: '/client/invoicing/new', label: 'Créer une facture', icon: FilePlus2 },
    { to: '/client/invoicing/quotes', label: 'Devis', icon: FileCheck2 },
    { to: '/client/invoicing/delivery-notes', label: 'Bons de livraison', icon: Truck },
    { to: '/client/invoicing/credit-notes', label: 'Avoirs clients', icon: FileMinus2 },
    { to: '/client/invoicing/customers', label: 'Clients commerciaux', icon: Users },
    { to: '/client/invoicing/suppliers', label: 'Fournisseurs', icon: Truck },
    { to: '/client/invoicing/products', label: 'Produits & Services', icon: Package },
    { to: '/client/invoicing/payments', label: 'Paiements', icon: CreditCard },
    { to: '/client/invoicing/journal', label: 'Journal des ventes', icon: BookOpen },
    { to: '/client/invoicing/settings', label: 'Paramètres facturation', icon: Settings },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderContent = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-[#172554] text-white">
        <div
          className={`flex h-16 items-center border-b border-white/10 px-4 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <div className="flex items-center gap-2">
            <BrandLogo collapsed={isCollapsed} light />
            {!isCollapsed && (
              <span className="rounded-md bg-[#3B82F6] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                Client
              </span>
            )}
          </div>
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

        {!isCollapsed && (
          <div className="mx-3 mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              Entreprise
            </p>
            <p className="truncate text-xs font-semibold text-white mt-0.5">
              {company?.name || currentUser?.companyName || 'Carthage Distribution SARL'}
            </p>
          </div>
        )}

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
                          item.badgeTone === 'warning'
                            ? 'bg-[#F59E0B] text-[#0F172A]'
                            : 'bg-[#3B82F6] text-white'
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

          {/* Phase 5 Invoicing Section ("Facturation") */}
          <div className="pt-3 mt-2 border-t border-white/10">
            {!isCollapsed ? (
              <>
                <button
                  type="button"
                  onClick={() => setInvoicingOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300 hover:text-white"
                >
                  <span>{t.clientNav.invoicing}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      invoicingOpen ? '' : '-rotate-90'
                    }`}
                  />
                </button>
                {invoicingOpen && (
                  <div className="mt-1 space-y-0.5">
                    {invoicingNavItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.end}
                          onClick={() => isMobile && setMobileOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-2.5 rounded-xl px-3 py-2 text-[12.5px] font-medium transition-all ${
                              isActive
                                ? 'bg-[#3B82F6]/30 text-white shadow-sm'
                                : 'text-slate-300 hover:bg-white/10 hover:text-white'
                            }`
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <NavLink
                to="/client/invoicing"
                onClick={() => isMobile && setMobileOpen(false)}
                title={t.clientNav.invoicing}
                className={({ isActive }) =>
                  `flex items-center justify-center rounded-xl px-2 py-2.5 text-slate-300 hover:bg-white/10 hover:text-white ${
                    isActive ? 'bg-white/15 text-white' : ''
                  }`
                }
              >
                <Receipt className="h-[18px] w-[18px]" />
              </NavLink>
            )}
          </div>
        </nav>

        <div className="border-t border-white/10 p-3">
          {!isCollapsed ? (
            <div className="rounded-xl bg-white/5 p-2.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-xs font-semibold text-white ring-2 ring-white/20">
                  {currentUser?.initials || 'AT'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {currentUser?.name || 'Amine Trabelsi'}
                  </p>
                  <p className="truncate text-[11px] text-slate-300">
                    {currentUser ? getUserRoleLabel(currentUser, language) : ''}
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/10 pt-2">
                <button
                  onClick={() => {
                    navigate('/client/profile');
                    if (isMobile) setMobileOpen(false);
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
                >
                  <User className="h-3.5 w-3.5" />
                  <span>{t.clientNav.profile}</span>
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
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] text-xs font-semibold text-white"
                title={currentUser?.name || 'Client'}
              >
                {currentUser?.initials || 'AT'}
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

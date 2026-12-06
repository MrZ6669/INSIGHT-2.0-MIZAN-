import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
  Inbox,
  MessageSquare,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { CashflowForecast, DeadlineRadar, LegalPointsPanel } from '../../components/insights/Insights';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatTND } from '../../utils/formatters';

export const ClientDashboardPage: React.FC = () => {
  const {
    t,
    language,
    currentUser,
    clientCompanies,
    accountants,
    clientRequests,
    documents,
    missingDocRequests,
    clientMessages,
    salesInvoices,
    onboardingDocs,
  } = useApp();
  const navigate = useNavigate();

  const clientId = currentUser?.clientId || '';
  const company = clientCompanies.find((c) => c.id === clientId);
  const companyName = company?.name || currentUser?.companyName || '';
  const assignedAcc = accountants.find((a) => a.id === company?.assignedAccountantId);

  const myRequests = clientRequests.filter(
    (r) => r.clientId === clientId || r.clientName === companyName
  );
  const myDocs = documents.filter(
    (d) => (d.clientId === clientId || d.client === companyName) && d.clientVisible !== false
  );
  const myMissingDocs = missingDocRequests.filter(
    (m) => m.clientId === clientId && m.status === 'pending'
  );
  const myAccountantMessages = clientMessages.filter(
    (m) => m.clientId === clientId && m.senderRole === 'accountant'
  );

  const totalCount = myRequests.length;
  const inProgressCount = myRequests.filter(
    (r) => r.status === 'received' || r.status === 'processing' || r.status === 'waiting_validation'
  ).length;
  const waitingDocsCount = myRequests.filter((r) => r.status === 'waiting_documents').length;
  const completedCount = myRequests.filter((r) => r.status === 'completed').length;

  // Invoicing and onboarding, from the client's own records in the database.
  const today = new Date().toISOString().slice(0, 10);
  const myInvoices = salesInvoices.filter((i) => i.clientId === clientId && i.status !== 'cancelled' && i.status !== 'draft');
  const openInvoices = myInvoices.filter((i) => i.remainingBalance > 0);
  const overdueInvoices = openInvoices.filter((i) => i.dueDate < today);
  const receivable = openInvoices.reduce((a, i) => a + i.remainingBalance, 0);
  const invoiced = myInvoices.reduce((a, i) => a + i.totalTtc, 0);
  const collected = myInvoices.reduce((a, i) => a + i.amountPaid, 0);
  const myOnboarding = onboardingDocs.filter((d) => d.clientId === clientId);
  const onboardingDone = myOnboarding.filter((d) => d.status === 'valide').length;

  const firstName = (currentUser?.name || '').split(' ')[0];

  const progressData = [
    {
      label: 'Reçues / En cours',
      count: myRequests.filter((r) => r.status === 'received' || r.status === 'processing').length,
      color: '#3B82F6',
    },
    {
      label: 'Pièces attendues',
      count: waitingDocsCount,
      color: '#F59E0B',
    },
    {
      label: 'En validation',
      count: myRequests.filter((r) => r.status === 'waiting_validation').length,
      color: '#7C3AED',
    },
    {
      label: 'Clôturées',
      count: completedCount,
      color: '#16A34A',
    },
  ];

  const kpiCards = [
    {
      label: t.clientPages.totalRequests,
      value: totalCount,
      icon: Inbox,
      accent: 'text-[#172554] bg-[#172554]/10',
      route: '/client/requests',
    },
    {
      label: t.clientPages.inProgressRequests,
      value: inProgressCount,
      icon: Clock,
      accent: 'text-[#3B82F6] bg-[#3B82F6]/10',
      route: '/client/tracking',
    },
    {
      label: t.clientPages.waitingDocsRequests,
      value: waitingDocsCount,
      icon: AlertCircle,
      accent: 'text-[#F59E0B] bg-[#F59E0B]/10',
      route: '/client/missing-documents',
    },
    {
      label: t.clientPages.completedRequests,
      value: completedCount,
      icon: CheckCircle2,
      accent: 'text-[#16A34A] bg-[#16A34A]/10',
      route: '/client/requests',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              Bonjour {firstName} 👋
            </h1>
            <Badge variant="primary">{companyName}</Badge>
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            {t.clientPages.dashboardSubtitle}
            {assignedAcc && (
              <span>
                {' '}
                · Comptable dédié : <strong className="text-[#0F172A]">{assignedAcc.name}</strong>
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => navigate('/client/documents')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#3B82F6] shadow-sm transition-colors"
          >
            <Upload className="h-4 w-4 text-[#3B82F6]" />
            <span>Déposer un document</span>
          </button>
          <button
            onClick={() => navigate('/client/new-request')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] shadow-sm transition-colors"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>{t.clientPages.newRequestBtn}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <button
              key={i}
              onClick={() => navigate(card.route)}
              className="text-start rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card hover:border-[#3B82F6]/40 hover:shadow-elevated transition-all"
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <ArrowRight className="h-4 w-4 text-slate-300" />
              </div>
              <p className="mt-4 text-xs font-medium text-[#64748B]">{card.label}</p>
              <p className="mt-1 text-3xl font-semibold text-[#0F172A] tabular-nums">
                {card.value}
              </p>
            </button>
          );
        })}
      </div>

      {/* Missing Docs Alert Banner if any */}
      {myMissingDocs.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/[0.07] px-5 py-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">
                {myMissingDocs.length} pièce(s) justificative(s) demandée(s) par{' '}
                {assignedAcc?.name || 'votre comptable'}
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                {myMissingDocs.map((m) => m.documentName).join(' · ')}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate('/client/missing-documents')}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors"
          >
            <span>Déposer maintenant</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Middle Row: Request Progress Chart + Latest Accountant Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Avancement de vos demandes
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Répartition en temps réel des dossiers de {companyName}
              </p>
            </div>
            {company && (
              <span className="rounded-xl bg-[#F8FAFC] border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#172554] tabular-nums">
                Activité suivie : {formatTND(company.monthlyVolumeTnd, language)}/mois
              </span>
            )}
          </div>

          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={progressData} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="count" name="Demandes" radius={[8, 8, 0, 0]} barSize={40}>
                  {progressData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-semibold text-[#0F172A]">
                Messages de votre comptable
              </h2>
              <button
                onClick={() => navigate('/client/messages')}
                className="text-xs font-semibold text-[#3B82F6] hover:underline"
              >
                Ouvrir messagerie
              </button>
            </div>

            {myAccountantMessages.length === 0 ? (
              <p className="text-xs text-[#64748B] py-6">Aucun message reçu pour le moment.</p>
            ) : (
              <div className="space-y-2.5">
                {myAccountantMessages.slice(-3).reverse().map((msg) => (
                  <button
                    key={msg.id}
                    onClick={() => navigate('/client/messages')}
                    className={`w-full text-start rounded-xl border p-3 transition-colors ${
                      !msg.read
                        ? 'border-[#3B82F6]/30 bg-[#3B82F6]/[0.04]'
                        : 'border-slate-200/80 bg-[#F8FAFC] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[#172554] flex items-center gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5 text-[#3B82F6]" />
                        {msg.senderName}
                      </span>
                      <span className="text-slate-400 tabular-nums">{msg.timestamp}</span>
                    </div>
                    <p className="text-xs text-[#0F172A] mt-1 line-clamp-2">{msg.content}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Invoicing + legal file */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F172A]">Ma facturation</h3>
            <button onClick={() => navigate('/client/invoicing/invoices')} className="text-xs font-semibold text-[#2563EB] hover:underline">Voir les factures</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { l: 'Facturé (TTC)', v: formatTND(invoiced), r: '/client/invoicing/invoices' },
              { l: 'Encaissé', v: formatTND(collected), r: '/client/invoicing/payments' },
              { l: 'Reste à encaisser', v: formatTND(receivable), r: '/client/invoicing/invoices' },
              { l: 'Factures échues', v: String(overdueInvoices.length), r: '/client/invoicing/invoices', warn: overdueInvoices.length > 0 },
            ].map((k) => (
              <button key={k.l} onClick={() => navigate(k.r)} className={`rounded-xl p-3 text-start hover:ring-1 hover:ring-[#2563EB]/40 ${k.warn ? 'bg-[#FEF2F2]' : 'bg-[#F8FAFC]'}`}>
                <p className="text-[11px] text-[#64748B]">{k.l}</p>
                <p className={`text-sm font-semibold ${k.warn ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>{k.v}</p>
              </button>
            ))}
          </div>
          {overdueInvoices.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {overdueInvoices.slice(0, 3).map((i) => (
                <li key={i.id} className="flex items-center justify-between rounded-lg border border-slate-200/80 px-3 py-1.5 text-xs">
                  <span className="text-[#0F172A]">{i.number} · {i.customerName}</span>
                  <span className="text-[#B91C1C]">échue le {i.dueDate} · {formatTND(i.remainingBalance)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F172A]">Dossier juridique</h3>
            <span className="text-xs text-[#64748B]">{onboardingDone}/{myOnboarding.length || 6} validés</span>
          </div>
          <div className="mb-3 h-1.5 rounded-full bg-slate-100">
            <div className="h-1.5 rounded-full bg-[#16A34A]" style={{ width: `${myOnboarding.length ? (100 * onboardingDone) / myOnboarding.length : 0}%` }} />
          </div>
          <ul className="space-y-1.5">
            {myOnboarding.map((d) => (
              <li key={d.id} className="flex items-center justify-between text-xs">
                <span className="text-[#0F172A]">{d.label}</span>
                <span className={d.status === 'valide' ? 'text-[#15803D]' : d.status === 'a_fournir' ? 'text-[#B91C1C]' : 'text-[#A16207]'}>
                  {{ valide: 'Validé', recu: 'Reçu', a_verifier: 'En vérification', a_fournir: 'À fournir' }[d.status]}
                </span>
              </li>
            ))}
          </ul>
          {myOnboarding.some((d) => d.status === 'a_fournir') && (
            <button onClick={() => navigate('/client/documents')} className="mt-3 text-xs font-semibold text-[#2563EB] hover:underline">Déposer les documents manquants</button>
          )}
        </Card>
      </div>

      {/* Deadlines + cash flow */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6"><DeadlineRadar clientId={clientId} compact limit={5} /></div>
        <div className="lg:col-span-6"><CashflowForecast clientId={clientId} /></div>
      </div>
      <LegalPointsPanel />

      {/* Bottom Row: Recent Requests + Recently Uploaded Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Demandes récentes</h2>
            <button
              onClick={() => navigate('/client/requests')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {myRequests.slice(0, 4).map((req) => (
              <button
                key={req.id}
                onClick={() => navigate('/client/tracking')}
                className="w-full py-3 flex items-center justify-between gap-3 text-start hover:bg-slate-50 px-2 -mx-2 rounded-xl transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#3B82F6]">
                      {req.id}
                    </span>
                    <span className="text-[11px] text-[#64748B]">{req.dateReceived}</span>
                  </div>
                  <p className="text-xs font-semibold text-[#0F172A] truncate mt-0.5">
                    {req.subject}
                  </p>
                </div>
                <Badge
                  variant={
                    req.status === 'completed'
                      ? 'success'
                      : req.status === 'waiting_documents'
                      ? 'warning'
                      : req.status === 'waiting_validation'
                      ? 'violet'
                      : 'primary'
                  }
                >
                  {req.status === 'completed'
                    ? 'Clôturée'
                    : req.status === 'waiting_documents'
                    ? 'Pièces attendues'
                    : req.status === 'waiting_validation'
                    ? 'Validation'
                    : req.status === 'processing'
                    ? 'En traitement'
                    : 'Reçue'}
                </Badge>
              </button>
            ))}
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#0F172A]">Documents récents</h2>
            <button
              onClick={() => navigate('/client/documents')}
              className="text-xs font-semibold text-[#3B82F6] hover:underline"
            >
              {t.dashboard.viewAll}
            </button>
          </div>
          <div className="space-y-2.5">
            {myDocs.slice(0, 4).map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="h-4 w-4 text-[#3B82F6] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0F172A] truncate">{doc.fileName}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {doc.uploadDate}
                      {doc.amountTnd ? ` · ${formatTND(doc.amountTnd, language)}` : ''}
                    </p>
                  </div>
                </div>
                <Badge variant={doc.status === 'analyzed' ? 'success' : 'primary'}>
                  {doc.status === 'analyzed' ? 'Traité' : 'En cours'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};

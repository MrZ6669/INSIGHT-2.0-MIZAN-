import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useMe, useSetLocale } from './api/queries.js'
import Layout from './components/Layout.jsx'
import { I18nProvider, useI18n } from './i18n/index.jsx'
import Login from './pages/Login.jsx'
import Board from './pages/Board.jsx'
import NewRequest from './pages/NewRequest.jsx'
import AuditLog from './pages/AuditLog.jsx'
import FileDetail from './pages/FileDetail.jsx'
import Clients from './pages/Clients.jsx'
import InternalNotes from './pages/InternalNotes.jsx'
import Approval, { ApprovalList } from './pages/Approval.jsx'
import { PortalEinvoice, PortalFile, PortalHome, PortalNewRequest } from './pages/Portal.jsx'
import { SystemStatus, Users } from './pages/Admin.jsx'
import { ClientFolderList, ClientWorkspace, TaxCalendar } from './pages/ClientFolders.jsx'
import { Messages, MissingDocuments, MyDocuments, Tracking } from './pages/MySpace.jsx'
import { Accountants, AdminOverview, Companies, MyCompany, Permissions, PlatformSettings } from './pages/Platform.jsx'

// Screens per role. The server enforces the same split: hiding a link is only for comfort.
function RoleRoutes({ role }) {
  if (role === 'client') {
    return (
      <>
        <Route index element={<PortalHome />} />
        <Route path="nouvelle-demande" element={<PortalNewRequest />} />
        <Route path="dossiers/:fileId" element={<PortalFile />} />
        <Route path="facturation-electronique" element={<PortalEinvoice />} />
        <Route path="mes-documents" element={<MyDocuments />} />
        <Route path="documents-demandes" element={<MissingDocuments />} />
        <Route path="messages" element={<Messages />} />
        <Route path="suivi" element={<Tracking />} />
        <Route path="mon-entreprise" element={<MyCompany />} />
      </>
    )
  }
  if (role === 'admin') {
    return (
      <>
        <Route index element={<AdminOverview />} />
        <Route path="utilisateurs" element={<Users />} />
        <Route path="entreprises" element={<Companies />} />
        <Route path="comptables" element={<Accountants />} />
        <Route path="permissions" element={<Permissions />} />
        <Route path="parametres" element={<PlatformSettings />} />
        <Route path="journal" element={<AuditLog />} />
        <Route path="systeme" element={<SystemStatus />} />
      </>
    )
  }
  return (
    <>
      <Route index element={<Board />} />
      <Route path="nouvelle-demande" element={<NewRequest />} />
      <Route path="journal" element={<AuditLog />} />
      <Route path="dossiers/:fileId" element={<FileDetail />} />
      <Route path="validation" element={<ApprovalList />} />
      <Route path="clients" element={<Clients />} />
      <Route path="notes-internes" element={<InternalNotes />} />
      <Route path="validation/:itemId" element={<Approval />} />
      <Route path="dossiers-clients" element={<ClientFolderList />} />
      <Route path="dossiers-clients/:clientId" element={<ClientWorkspace />} />
      <Route path="calendrier" element={<TaxCalendar />} />
    </>
  )
}

function Shell({ me }) {
  const { t, setLang } = useI18n()
  const profileLocale = me.data?.locale
  useEffect(() => { if (profileLocale) setLang(profileLocale, false) }, [profileLocale, setLang])
  if (me.isLoading) return <p className="p-8 text-slate-500">{t.common.loading}</p>
  if (!me.data) return <Login />
  return (
    <Routes>
      <Route element={<Layout me={me.data} />}>
        {RoleRoutes({ role: me.data.role })}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  const me = useMe()
  const setLocale = useSetLocale()
  const signedIn = !!me.data
  const save = (l) => { if (signedIn) setLocale.mutate(l) }
  return <I18nProvider onChange={save}><Shell me={me} /></I18nProvider>
}

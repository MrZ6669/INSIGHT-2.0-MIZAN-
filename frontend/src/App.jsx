import { Navigate, Route, Routes } from 'react-router-dom'
import { useMe } from './api/queries.js'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Board from './pages/Board.jsx'
import NewRequest from './pages/NewRequest.jsx'
import AuditLog from './pages/AuditLog.jsx'
import FileDetail from './pages/FileDetail.jsx'
import Clients from './pages/Clients.jsx'
import InternalNotes from './pages/InternalNotes.jsx'
import Approval, { ApprovalList } from './pages/Approval.jsx'

export default function App() {
  const me = useMe()
  if (me.isLoading) return <p className="p-8 text-slate-500">Chargement…</p>
  if (!me.data) return <Login />
  return (
    <Routes>
      <Route element={<Layout user={me.data.username} />}>
        <Route index element={<Board />} />
        <Route path="nouvelle-demande" element={<NewRequest />} />
        <Route path="journal" element={<AuditLog />} />
        <Route path="dossiers/:fileId" element={<FileDetail />} />
        <Route path="validation" element={<ApprovalList />} />
        <Route path="clients" element={<Clients />} />
        <Route path="notes-internes" element={<InternalNotes />} />
        <Route path="validation/:itemId" element={<Approval />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

// TanStack Query hooks, one per endpoint. Keep in sync with the FastAPI routes (/api/openapi.json).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client.js'

export const useMe = () =>
  useQuery({ queryKey: ['me'], queryFn: () => api('/auth/me'), retry: false })

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (creds) => api('/auth/login', { method: 'POST', body: creds }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] }),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api('/auth/logout', { method: 'POST' }),
    onSuccess: () => qc.clear(),
  })
}

export const useFiles = () =>
  useQuery({ queryKey: ['files'], queryFn: () => api('/files'), refetchInterval: 5000 })

export const useFile = (id) =>
  useQuery({ queryKey: ['files', id], queryFn: () => api(`/files/${id}`), refetchInterval: 5000, enabled: !!id })

export const useClients = (enabled = true) =>
  useQuery({ queryKey: ['clients'], queryFn: () => api('/clients'), refetchInterval: 15000, enabled })

// Multipart: text, client_id, channel, sender_ref and files[] (PDF, XML, JPG, PNG).
export function useCreateRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ files = [], ...fields }) => {
      const fd = new FormData()
      Object.entries(fields).forEach(([k, v]) => v != null && v !== '' && fd.append(k, v))
      files.forEach((f) => fd.append('files', f))
      return api('/requests', { method: 'POST', body: fd })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['files'] }),
  })
}

export function useAddDocuments(fileId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (files) => {
      const fd = new FormData()
      files.forEach((f) => fd.append('files', f))
      return api(`/files/${fileId}/documents`, { method: 'POST', body: fd })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['files'] }),
  })
}

export const useOutbox = (status = 'pending_approval') =>
  useQuery({ queryKey: ['outbox', status], queryFn: () => api(`/outbox?status=${status}`), refetchInterval: 5000 })

export const useOutboxItem = (id) =>
  useQuery({ queryKey: ['outbox', 'item', id], queryFn: () => api(`/outbox/${id}`), enabled: !!id })

function useOutboxAction(action) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }) => api(`/outbox/${id}/${action}`, { method: 'POST', body }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['outbox'] })
      qc.invalidateQueries({ queryKey: ['files'] })
    },
  })
}

export const useApprove = () => useOutboxAction('approve')
export const useReject = () => useOutboxAction('reject')
export const useSendDirect = () => useOutboxAction('send')

export const previewUrl = (docId) => `/api/documents/${docId}/preview`

// `filters` is a file id (string) or an object {file_id, actor, action, result, data_class}.
export const useAudit = (filters) => {
  const f = typeof filters === 'string' ? { file_id: filters } : (filters ?? {})
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString()
  return useQuery({
    queryKey: ['audit', qs || 'all'],
    queryFn: () => api(`/audit${qs ? `?${qs}` : ''}`),
    refetchInterval: 5000,
  })
}

export const useVerifyChain = () => useMutation({ mutationFn: () => api('/audit/verify') })

export const useHealth = (enabled = true) =>
  useQuery({ queryKey: ['health'], queryFn: () => api('/health'), refetchInterval: 15000, enabled })

export function useDecideAlert() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }) => api(`/alerts/${id}/decision`, { method: 'POST', body: { status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['files'] }),
  })
}

export const useNotes = (status = 'open') =>
  useQuery({ queryKey: ['notes', status], queryFn: () => api(`/notes?status=${status}`), refetchInterval: 10000 })

export function useCloseNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id) => api(`/notes/${id}/close`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notes'] })
      qc.invalidateQueries({ queryKey: ['files'] })
    },
  })
}

export function useEinvoiceAdvice() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (clientId) => api(`/clients/${clientId}/einvoice-advice`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['outbox'] })
      qc.invalidateQueries({ queryKey: ['files'] })
    },
  })
}

export const useLegalBasis = () => useQuery({ queryKey: ['legal-basis'], queryFn: () => api('/legal-basis'), staleTime: Infinity })

export const useCopilot = () =>
  useMutation({ mutationFn: ({ message, lang }) => api('/copilot', { method: 'POST', body: { message, lang } }) })

export const useProposeExport = (fileId) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (format) => api(`/files/${fileId}/export`, { method: 'POST', body: { format } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['file', fileId] }); qc.invalidateQueries({ queryKey: ['outbox'] }) },
  })
}

export const useScanInbox = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api('/intake/emails/scan', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['files'] }),
  })
}

export const useCloudPayloads = () =>
  useQuery({ queryKey: ['cloud-payloads'], queryFn: () => api('/trust/cloud-payloads?limit=10'), refetchInterval: 10000 })

// Plain link: the browser downloads the approved export with the session cookie (GET, no CSRF header needed).
export const downloadUrl = (outboxId) => `/api/outbox/${outboxId}/download`

// ---- Language (saved on the user profile) ----
export function useSetLocale() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (locale) => api('/auth/me/locale', { method: 'POST', body: { locale } }),
    onSuccess: (me) => qc.setQueryData(['me'], me),
  })
}

// ---- Client portal: only the logged-in client's own files ----
export const usePortalFiles = () =>
  useQuery({ queryKey: ['portal', 'files'], queryFn: () => api('/portal/files'), refetchInterval: 5000 })

export const usePortalFile = (id) =>
  useQuery({ queryKey: ['portal', 'file', id], queryFn: () => api(`/portal/files/${id}`), enabled: !!id, refetchInterval: 5000 })

export const usePortalEinvoice = () =>
  useQuery({ queryKey: ['portal', 'einvoice'], queryFn: () => api('/portal/einvoice') })

export function usePortalRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ text, files }) => {
      const form = new FormData()
      form.append('text', text)
      for (const f of files ?? []) form.append('files', f)
      return api('/portal/requests', { method: 'POST', body: form })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['portal'] }),
  })
}

export function usePortalDocuments(fileId) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (files) => {
      const form = new FormData()
      for (const f of files) form.append('files', f)
      return api(`/portal/files/${fileId}/documents`, { method: 'POST', body: form })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['portal'] }),
  })
}

// ---- Admin: users and system status ----
export const useUsers = () => useQuery({ queryKey: ['admin', 'users'], queryFn: () => api('/admin/users') })
export const useAdminClients = () => useQuery({ queryKey: ['admin', 'clients'], queryFn: () => api('/admin/clients') })
export const useSystemStatus = () =>
  useQuery({ queryKey: ['admin', 'status'], queryFn: () => api('/admin/status'), refetchInterval: 10000 })

function useAdminMutation(fn) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users'] }) })
}
export const useCreateUser = () => useAdminMutation((body) => api('/admin/users', { method: 'POST', body }))
export const useSetActive = () =>
  useAdminMutation(({ username, active }) => api(`/admin/users/${username}/active`, { method: 'POST', body: { active } }))
export const useResetPassword = () =>
  useAdminMutation(({ username, password }) => api(`/admin/users/${username}/password`, { method: 'POST', body: { password } }))

// ---- Client folders (DMS), missing documents, monthly workflow, tax calendar ----
const toForm = (fields, files) => {
  const fd = new FormData()
  Object.entries(fields).forEach(([k, v]) => v != null && v !== '' && fd.append(k, String(v)))
  for (const f of files ?? []) fd.append('files', f)
  return fd
}

// Accountant
export const useClientFolder = (clientId) =>
  useQuery({ queryKey: ['dms', clientId], queryFn: () => api(`/dms/${clientId}`), enabled: !!clientId, refetchInterval: 5000 })
export const useTaxCalendar = () => useQuery({ queryKey: ['dms', 'calendar'], queryFn: () => api('/dms/calendar') })

function useDmsMutation(fn) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['dms'] }); qc.invalidateQueries({ queryKey: ['files'] }); qc.invalidateQueries({ queryKey: ['outbox'] }) },
  })
}
export const useFolderUpload = (clientId) =>
  useDmsMutation(({ files, ...fields }) => api(`/dms/${clientId}/upload`, { method: 'POST', body: toForm(fields, files) }))
export const useAskMissing = (clientId) =>
  useDmsMutation((body) => api(`/dms/${clientId}/missing`, { method: 'POST', body }))
export const useSetWorkflow = (clientId) =>
  useDmsMutation((body) => api(`/dms/${clientId}/workflow`, { method: 'PUT', body }))

// Client (own company only)
export const useMyFolder = () => useQuery({ queryKey: ['portal', 'dms'], queryFn: () => api('/portal/dms'), refetchInterval: 5000 })
export const useMyMessages = () => useQuery({ queryKey: ['portal', 'messages'], queryFn: () => api('/portal/messages'), refetchInterval: 10000 })
export const useMyMissing = () => useQuery({ queryKey: ['portal', 'missing'], queryFn: () => api('/portal/missing'), refetchInterval: 5000 })
export const useMyWorkflow = () => useQuery({ queryKey: ['portal', 'workflow'], queryFn: () => api('/portal/workflow') })
export const useMyCalendar = () => useQuery({ queryKey: ['portal', 'calendar'], queryFn: () => api('/portal/calendar') })
export function useMyFolderUpload() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ files, ...fields }) => api('/portal/dms/upload', { method: 'POST', body: toForm(fields, files) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['portal'] }),
  })
}
export const myPreviewUrl = (docId) => `/api/portal/documents/${docId}/preview`

// ---- Notifications (every role, own only), platform, companies, accountants, settings, profile ----
export const useNotifications = () =>
  useQuery({ queryKey: ['notifications'], queryFn: () => api('/notifications'), refetchInterval: 10000 })
export function useReadNotifications() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids) => api('/notifications/read', { method: 'POST', body: { ids: ids ?? null } }),
    onSuccess: (data) => qc.setQueryData(['notifications'], data),
  })
}
export const usePlatform = () => useQuery({ queryKey: ['platform'], queryFn: () => api('/platform') })

function useAdminWrite(fn, keys) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: fn, onSuccess: () => keys.forEach((k) => qc.invalidateQueries({ queryKey: k })) })
}
export const useCompanies = () => useQuery({ queryKey: ['admin', 'companies'], queryFn: () => api('/admin/companies') })
export const useCreateCompany = () =>
  useAdminWrite((body) => api('/admin/companies', { method: 'POST', body }), [['admin']])
export const useUpdateCompany = () =>
  useAdminWrite(({ id, ...body }) => api(`/admin/companies/${id}`, { method: 'PUT', body }), [['admin']])
export const useAccountants = () => useQuery({ queryKey: ['admin', 'accountants'], queryFn: () => api('/admin/accountants') })
export const useAssign = () =>
  useAdminWrite(({ username, client_ids }) => api(`/admin/accountants/${username}/clients`, { method: 'PUT', body: { client_ids } }), [['admin']])
export const useSettings = () => useQuery({ queryKey: ['admin', 'settings'], queryFn: () => api('/admin/settings') })
export const useSaveSettings = () =>
  useAdminWrite((body) => api('/admin/settings', { method: 'PUT', body }), [['admin', 'settings'], ['platform']])
export const usePermissions = () => useQuery({ queryKey: ['admin', 'permissions'], queryFn: () => api('/admin/permissions') })
export const useEditUser = () =>
  useAdminWrite(({ username, ...body }) => api(`/admin/users/${username}`, { method: 'PUT', body }), [['admin']])

export const useMyProfile = () => useQuery({ queryKey: ['portal', 'profile'], queryFn: () => api('/portal/profile') })
export function useSaveContact() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body) => api('/portal/profile', { method: 'PATCH', body }),
    onSuccess: (data) => qc.setQueryData(['portal', 'profile'], data),
  })
}

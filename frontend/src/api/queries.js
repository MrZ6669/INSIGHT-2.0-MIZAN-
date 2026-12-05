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

export const useClients = () => useQuery({ queryKey: ['clients'], queryFn: () => api('/clients'), refetchInterval: 15000 })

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

export const useHealth = () => useQuery({ queryKey: ['health'], queryFn: () => api('/health'), refetchInterval: 15000 })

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
  useMutation({ mutationFn: (message) => api('/copilot', { method: 'POST', body: { message } }) })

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

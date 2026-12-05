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

export const useClients = () => useQuery({ queryKey: ['clients'], queryFn: () => api('/clients') })

export function useCreateRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body) => api('/requests', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['files'] }),
  })
}

export const useAudit = (fileId) =>
  useQuery({
    queryKey: ['audit', fileId ?? 'all'],
    queryFn: () => api(`/audit${fileId ? `?file_id=${encodeURIComponent(fileId)}` : ''}`),
    refetchInterval: 5000,
  })

export const useVerifyChain = () => useMutation({ mutationFn: () => api('/audit/verify') })

export const useHealth = () => useQuery({ queryKey: ['health'], queryFn: () => api('/health'), refetchInterval: 15000 })

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AuditLog from './AuditLog.jsx'

test('filters are sent to the server', async () => {
  globalThis.fetch = vi.fn(() => Promise.resolve(new Response('[]', { headers: { 'content-type': 'application/json' } })))
  render(<QueryClientProvider client={new QueryClient()}><AuditLog /></QueryClientProvider>)
  fireEvent.change(screen.getByLabelText('Données'), { target: { value: 'SENSITIVE' } })
  fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'llm.' } })
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledWith(
    '/api/audit?data_class=SENSITIVE&action=llm.', expect.anything()))
})

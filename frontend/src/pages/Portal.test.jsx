import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import Copilot from '../components/Copilot.jsx'
import { I18nProvider } from '../i18n/index.jsx'
import Login from './Login.jsx'
import { PortalHome } from './Portal.jsx'

const json = (data) => Promise.resolve(new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } }))

function wrap(ui) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nProvider><MemoryRouter>{ui}</MemoryRouter></I18nProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => localStorage.clear())

test('switching to Arabic turns the page right-to-left', () => {
  globalThis.fetch = vi.fn(() => new Promise(() => {}))
  wrap(<Login />)
  fireEvent.change(screen.getByLabelText('Langue'), { target: { value: 'ar' } })
  expect(document.documentElement.dir).toBe('rtl')
  expect(screen.getByRole('button', { name: 'دخول' })).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('اللغة'), { target: { value: 'en' } })
  expect(document.documentElement.dir).toBe('ltr')
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument()
})

test('portal shows neutral statuses and a banner when the firm waits for the client', async () => {
  globalThis.fetch = vi.fn((url) => (String(url).includes('/portal/files')
    ? json([{ id: 'f1', status: 'waiting_for_you', type: 'invoice_to_record', created_at: '2026-12-05T10:00:00Z', messages: 1 },
      { id: 'f2', status: 'in_progress', type: 'vat_monthly', created_at: '2026-12-05T09:00:00Z', messages: 0 }])
    : json({ username: 'dar-yasmine', role: 'client', client_name: 'Dar Yasmine', locale: 'fr' })))
  wrap(<PortalHome />)
  // each status appears in its figure card and on the file's badge
  expect(await screen.findAllByText('Documents demandés')).toHaveLength(2)
  expect(screen.getAllByText('En cours de traitement')).toHaveLength(2)
  expect(screen.getByRole('status')).toHaveTextContent('attend un document')
})

test('the copilot sends the UI language and shows client examples', async () => {
  localStorage.setItem('mizan.lang', 'en')
  globalThis.fetch = vi.fn(() => json({ action: 'query', answer: 'Your files: 1 in progress, 0 with documents requested, 0 done.' }))
  wrap(<Copilot role="client" open onClose={() => {}} />)
  fireEvent.click(screen.getByRole('button', { name: 'How are my files going?' }))
  expect(await screen.findByText(/Your files:/)).toBeInTheDocument()
  await waitFor(() => expect(JSON.parse(globalThis.fetch.mock.calls[0][1].body)).toEqual(
    { message: 'How are my files going?', lang: 'en' }))
})

test('a client can attach a file in the copilot: it becomes a portal request', async () => {
  localStorage.setItem('mizan.lang', 'fr')
  globalThis.fetch = vi.fn(() => json({ file_id: 'f9', status: 'in_progress' }))
  wrap(<Copilot role="client" open onClose={() => {}} />)
  const file = new File(['%PDF'], 'facture.pdf', { type: 'application/pdf' })
  fireEvent.change(screen.getByLabelText('Joindre un fichier'), { target: { files: [file] } })
  fireEvent.change(screen.getByLabelText('Message au copilote'), { target: { value: 'Voici ma facture' } })
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled())
  const [url, opts] = globalThis.fetch.mock.calls[0]
  expect(url).toBe('/api/portal/requests')
  expect(opts.body.get('text')).toBe('Voici ma facture')
  expect(opts.body.get('files').name).toBe('facture.pdf')
  expect(await screen.findByText(/1 fichier/)).toBeInTheDocument()
})

test('the bell shows the unread count and translates each notification', async () => {
  localStorage.setItem('mizan.lang', 'en')
  const { default: NotificationBell } = await import('../components/NotificationBell.jsx')
  globalThis.fetch = vi.fn(() => json({ unread: 1, items: [{ id: 'n1', kind: 'messageReceived', params: { subject: 'Your invoices' },
    route: '/messages', severity: 'info', read: false, created_at: '2026-12-06T01:00:00Z' }] }))
  wrap(<NotificationBell />)
  const bell = await screen.findByRole('button', { name: 'Notifications (1)' })
  fireEvent.click(bell)
  expect(screen.getByText('New message from the firm: Your invoices')).toBeInTheDocument()
})

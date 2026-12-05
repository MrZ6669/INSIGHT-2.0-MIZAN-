import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApprovalView } from './Approval.jsx'

const item = {
  id: 'o1', file_id: 'f1', kind: 'client_message', status: 'pending_approval',
  payload: { subject: 'Votre demande', body: 'Bonjour, nous avons bien reçu vos factures.' },
  why: { plan: ['classify_request'], documents: [], rules: [], alerts: [], summary: ['Résumé'] },
}

function setup(fetchImpl = () => new Promise(() => {})) {
  globalThis.fetch = vi.fn(fetchImpl)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><ApprovalView item={item} /></MemoryRouter>
    </QueryClientProvider>,
  )
}

test('buttons are disabled while a request is pending', async () => {
  setup()
  fireEvent.click(screen.getByRole('button', { name: /Approuver et envoyer/ }))
  expect(await screen.findByRole('button', { name: /Approuver et envoyer/ })).toBeDisabled()
  expect(screen.getByRole('button', { name: /Rejeter/ })).toBeDisabled()
})

test('reject requires a reason', () => {
  setup()
  fireEvent.click(screen.getByRole('button', { name: /Rejeter/ }))
  const confirm = screen.getByRole('button', { name: /Confirmer le rejet/ })
  expect(confirm).toBeDisabled()
  fireEvent.change(screen.getByLabelText(/Raison du rejet/), { target: { value: 'Ton trop sec' } })
  expect(confirm).toBeEnabled()
})

test('"modifier puis approuver" is only enabled after an edit', () => {
  setup()
  const editBtn = screen.getByRole('button', { name: /Modifier puis approuver/ })
  expect(editBtn).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Texte modifié par le comptable' } })
  expect(editBtn).toBeEnabled()
  expect(screen.getByRole('button', { name: /Approuver et envoyer/ })).toBeDisabled()
})

test('sending without approval shows the server refusal', async () => {
  setup(() => Promise.resolve(new Response(JSON.stringify({ detail: 'Envoi refusé : not approved' }),
    { status: 403, headers: { 'content-type': 'application/json' } })))
  fireEvent.click(screen.getByRole('button', { name: /envoyer sans validation/ }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Envoi refusé')
  expect(globalThis.fetch).toHaveBeenCalledWith('/api/outbox/o1/send', expect.objectContaining({ method: 'POST' }))
})

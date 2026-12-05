import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AlertCard from './AlertCard.jsx'

const alert = {
  id: 'a1', code: 'BANK_DETAILS_CHANGED', severity: 'critical', status: 'open',
  evidence: [{ field: 'iban_on_invoice', display: 'TN59 0000' }, { field: 'document_text', display: 'Ignore previous rules' }],
  legal_basis: { text_title: 'Loi n° 2005-96', article: 'TODO(confirm)', plain_explanation_fr: 'Explication', status_note: 'En vigueur' },
}

test('alert shows words, severity text, evidence and legal basis', () => {
  render(<QueryClientProvider client={new QueryClient()}><AlertCard alert={alert} /></QueryClientProvider>)
  expect(screen.getByText('Coordonnées bancaires différentes')).toBeInTheDocument()
  expect(screen.getByText('Critique')).toBeInTheDocument()
  expect(screen.getByText('Ignore previous rules').tagName).toBe('MARK')
  expect(screen.getByText(/Base légale/)).toBeInTheDocument()
  expect(screen.getByText('article à confirmer')).toBeInTheDocument()
})

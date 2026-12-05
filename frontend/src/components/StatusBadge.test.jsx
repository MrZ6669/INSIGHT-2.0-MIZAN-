import { render, screen } from '@testing-library/react'
import StatusBadge from './StatusBadge.jsx'

test('status is written in words, not only colour', () => {
  render(<StatusBadge state="NEEDS_HUMAN" />)
  expect(screen.getByText('À vérifier par un comptable')).toBeInTheDocument()
})

test('unknown state falls back to its code', () => {
  render(<StatusBadge state="SOMETHING" />)
  expect(screen.getByText('SOMETHING')).toBeInTheDocument()
})

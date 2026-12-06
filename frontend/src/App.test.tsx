import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { App } from './App';

const json = (data: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } }));

afterEach(() => {
  vi.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

test('no session: the sign-in form is shown and nothing comes from mock data', async () => {
  globalThis.fetch = vi.fn(() => json({ detail: 'not signed in' }, 401)) as typeof fetch;
  window.history.pushState({}, '', '/');
  render(<App />);
  expect(await screen.findByRole('button', { name: /connexion|se connecter|sign in/i })).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/Sarah Ben Ali|Carthage Distribution/);
});

test('signed in: every collection comes from /api/workspace', async () => {
  const snapshot = {
    role: 'client',
    clientCompanies: [{ id: 'c-1', name: 'Demo SARL (fictitious)', assignedAccountantId: '', accountantIds: [] }],
    clientRequests: [], documents: [], missingDocRequests: [], clientMessages: [], clientFolders: [], clientFiles: [],
    accountingPeriods: [], obligations: [], notifications: [], monthlyFinancial: [], validations: [], anomalies: [],
    analyzedFiles: [], transactions: [], activityLogs: [], accountingTasks: [], onboardingDocs: [], accountants: [],
    kpis: { documentsAnalyzed: 0, transactionsReconciled: 0, anomaliesDetected: 0, pendingValidations: 0 },
  };
  const calls: string[] = [];
  globalThis.fetch = vi.fn((url: string) => {
    calls.push(url);
    if (url === '/api/auth/me')
      return json({ username: 'demo', role: 'client', client_id: 'c-1', client_name: 'Demo SARL (fictitious)', locale: 'fr' });
    if (url === '/api/workspace') return json(snapshot);
    return json({});
  }) as unknown as typeof fetch;
  window.history.pushState({}, '', '/client');
  render(<App />);
  await waitFor(() => expect(calls).toContain('/api/workspace'));
  expect((await screen.findAllByText(/Demo SARL \(fictitious\)/)).length).toBeGreaterThan(0);
});

test('client: the Copilot opens and sends attached documents to the firm', async () => {
  const { fireEvent } = await import('@testing-library/react');
  const posted: { url: string; body: unknown }[] = [];
  globalThis.fetch = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'POST') posted.push({ url, body: init.body });
    if (url === '/api/auth/me')
      return json({ username: 'demo', role: 'client', client_id: 'c-1', client_name: 'Demo SARL (fictitious)', locale: 'en' });
    if (url === '/api/workspace') return json({ role: 'client', clientCompanies: [], notifications: [] });
    if (url === '/api/portal/requests') return json({ file_id: 'f1', state: 'RECEIVED' }, 201);
    return json({});
  }) as unknown as typeof fetch;
  window.history.pushState({}, '', '/client');
  render(<App />);
  fireEvent.click((await screen.findAllByRole('button', { name: /copilot/i }))[0]);
  expect(await screen.findByText('Where is my file at?')).toBeInTheDocument();
  const input = document.querySelector('input[type=file][multiple]') as HTMLInputElement;
  const file = new File(['%PDF'], 'invoice.pdf', { type: 'application/pdf' });
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.click(screen.getByRole('button', { name: /Envoyer|Send|إرسال/ }));
  await waitFor(() => expect(posted.some((p) => p.url === '/api/portal/requests' && p.body instanceof FormData)).toBe(true));
  const fd = posted.find((p) => p.url === '/api/portal/requests')!.body as FormData;
  expect((fd.get('files') as File).name).toBe('invoice.pdf');
});

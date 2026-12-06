// Same-origin /api only; always sends the header the backend requires against CSRF. No secrets here.
export class ApiError extends Error {
  status: number;
  constructor(status: number, detail: unknown) {
    super(typeof detail === 'string' ? detail : `Erreur ${status}`);
    this.status = status;
  }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const isForm = opts.body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? 'GET',
    credentials: 'same-origin',
    headers: {
      'X-Requested-With': 'insight-ui',
      ...(opts.body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
    },
    body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
  });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  if (!res.ok) throw new ApiError(res.status, data?.detail);
  return data as T;
}

export function form(fields: Record<string, string | undefined | null>, files: File[] = []): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) fd.append(k, v);
  for (const f of files) fd.append('files', f);
  return fd;
}

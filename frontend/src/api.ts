// Same-origin /api only; always sends the header the backend requires against CSRF. No secrets here.
export class ApiError extends Error {
  status: number;
  constructor(status: number, detail: unknown) {
    super(ApiError.text(status, detail));
    this.status = status;
  }

  /** FastAPI sends a string, or for a rejected field a list of {loc, msg}: show the server's own words. */
  static text(status: number, detail: unknown): string {
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      const msgs = detail
        .map((d) => String((d as { msg?: string })?.msg ?? '').replace(/^Value error, /, ''))
        .filter(Boolean);
      if (msgs.length) return Array.from(new Set(msgs)).join(' · ');
    }
    return `Erreur ${status}`;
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

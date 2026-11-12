// Единая точка для запросов к серверу. Ошибки приходят как { error: "ключ" },
// текст на нужном языке подставляет клиент.

export class ApiError extends Error {
  constructor(public status: number, public key: string, public data?: Record<string, unknown>) {
    super(key);
  }
}

const TOKEN_KEY = 'kidcode.token';
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? '';

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
export function setToken(t: string | null) {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* приватный режим */ }
}

interface Opts {
  timeoutMs?: number;
  auth?: boolean;
}

async function request<T>(method: string, path: string, body?: unknown, opts: Opts = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 15000);
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (opts.auth !== false && token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
      credentials: 'omit',
    });
  } catch {
    throw new ApiError(0, 'error.network');
  } finally {
    clearTimeout(timer);
  }
  let data: unknown = null;
  const ct = res.headers.get('content-type') ?? '';
  if (ct.includes('application/json')) {
    try { data = await res.json(); } catch { data = null; }
  }
  if (!res.ok) {
    const d = (data ?? {}) as Record<string, unknown>;
    if (res.status === 401) setToken(null);
    throw new ApiError(res.status, typeof d.error === 'string' ? d.error : 'error.server', d);
  }
  if (data === null) throw new ApiError(res.status, 'error.server');
  return data as T;
}

export const api = {
  get: <T>(p: string, o?: Opts) => request<T>('GET', p, undefined, o),
  post: <T>(p: string, b?: unknown, o?: Opts) => request<T>('POST', p, b ?? {}, o),
  put: <T>(p: string, b?: unknown, o?: Opts) => request<T>('PUT', p, b ?? {}, o),
  del: <T>(p: string, o?: Opts) => request<T>('DELETE', p, undefined, o),
};

/** Thin fetch client for the Mero Sahara API (see backend docs/FRONTEND_INTEGRATION.md). */

// Same origin by default (Oracle: dashboard and API on one domain; dev: Vite proxy).
// When the dashboard is hosted elsewhere (e.g. Cloudflare), set VITE_API_BASE at
// build time to the backend origin, e.g. https://merosahara.duckdns.org
const BASE = `${(import.meta.env.VITE_API_BASE ?? '').replace(/\/+$/, '')}/api/v1`
const ACCESS = 'ms_admin_access'
const REFRESH = 'ms_admin_refresh'

export type Page<T> = {
  results: T[]
  count: number
  total_pages: number
  current_page: number
  page_size: number
}

export class ApiError extends Error {
  status: number
  errors: Record<string, string[]>
  constructor(status: number, message: string, errors: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* storage unavailable — session lasts until reload */
  }
}

export const tokens = {
  get access() {
    return read(ACCESS)
  },
  get refresh() {
    return read(REFRESH)
  },
  set(access: string | null, refresh?: string | null) {
    write(ACCESS, access)
    if (refresh !== undefined) write(REFRESH, refresh)
  },
  clear() {
    write(ACCESS, null)
    write(REFRESH, null)
  },
}

let onLoggedOut: () => void = () => {}
export function setLoggedOutHandler(fn: () => void) {
  onLoggedOut = fn
}

let refreshing: Promise<boolean> | null = null
async function refreshAccess(): Promise<boolean> {
  const refresh = tokens.refresh
  if (!refresh) return false
  refreshing ??= fetch(`${BASE}/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  })
    .then(async (r) => {
      if (!r.ok) return false
      const d = await r.json()
      tokens.set(d.access, d.refresh ?? refresh)
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

type Query = Record<string, string | number | boolean | null | undefined>

export function qs(q?: Query): string {
  if (!q) return ''
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

async function errorFrom(r: Response): Promise<ApiError> {
  let body: { message?: string; detail?: string; errors?: Record<string, string[]> } = {}
  try {
    body = await r.json()
  } catch {
    /* non-JSON error */
  }
  const fallback: Record<number, string> = {
    403: 'You do not have permission to do this.',
    404: 'Not found.',
    413: 'The file is too large.',
    429: 'Too many requests — wait a moment and try again.',
  }
  return new ApiError(
    r.status,
    body.message ?? body.detail ?? fallback[r.status] ?? `Request failed (${r.status})`,
    body.errors ?? {},
  )
}

async function send(method: string, path: string, body?: unknown, retry = true): Promise<Response> {
  const headers: Record<string, string> = {}
  const access = tokens.access
  if (access) headers.Authorization = `Bearer ${access}`
  let payload: BodyInit | undefined
  if (body instanceof FormData) payload = body
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let r: Response
  try {
    r = await fetch(`${BASE}${path}`, { method, headers, body: payload })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the backend is running.')
  }
  if (r.status === 401 && retry && tokens.refresh) {
    if (await refreshAccess()) return send(method, path, body, false)
    tokens.clear()
    onLoggedOut()
  }
  if (!r.ok) throw await errorFrom(r)
  return r
}

async function json<T>(r: Response): Promise<T> {
  if (r.status === 204) return undefined as T
  const text = await r.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T = any>(path: string, q?: Query) => send('GET', path + qs(q)).then((r) => json<T>(r)),
  post: <T = any>(path: string, body?: unknown) => send('POST', path, body ?? {}).then((r) => json<T>(r)),
  patch: <T = any>(path: string, body?: unknown) => send('PATCH', path, body ?? {}).then((r) => json<T>(r)),
  put: <T = any>(path: string, body?: unknown) => send('PUT', path, body ?? {}).then((r) => json<T>(r)),
  del: <T = any>(path: string) => send('DELETE', path).then((r) => json<T>(r)),
  /** Downloads a file response (PDF/CSV/XLSX) via the authenticated client. */
  async download(path: string, q?: Query, fallbackName = 'download') {
    const r = await send('GET', path + qs(q))
    const cd = r.headers.get('Content-Disposition') ?? ''
    const name = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd)?.[1] ?? fallbackName
    const url = URL.createObjectURL(await r.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = decodeURIComponent(name)
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  },
}

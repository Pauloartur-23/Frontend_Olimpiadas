/** Cliente da API: cookies HttpOnly (JWT) + CSRF, sem token no JavaScript.
 *  Em dev e em produção a API fica no mesmo site (proxy do Vite / rewrite da hospedagem). */

const BASE = (import.meta.env.VITE_API_URL as string | undefined) || '/api/v1'
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export class ApiError extends Error {
  status: number
  fields: Record<string, string[]>
  constructor(status: number, message: string, fields: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

function cookie(name: string): string {
  const row = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return row ? decodeURIComponent(row.split('=')[1]) : ''
}

let csrfReady: Promise<void> | null = null
function ensureCsrf(): Promise<void> {
  if (cookie('csrftoken')) return Promise.resolve()
  csrfReady ??= fetch(`${BASE}/csrf/`, { credentials: 'include' }).then(() => undefined)
  return csrfReady
}

let refreshing: Promise<boolean> | null = null
function refreshSession(): Promise<boolean> {
  refreshing ??= raw('POST', '/refresh/')
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

async function raw(method: string, path: string, body?: unknown): Promise<Response> {
  if (UNSAFE.has(method)) await ensureCsrf()
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (UNSAFE.has(method)) headers['X-CSRFToken'] = cookie('csrftoken')
  return fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function messageFrom(data: unknown, status: number): { message: string; fields: Record<string, string[]> } {
  const fallback = status >= 500 ? 'O servidor teve um problema. Tente de novo em instantes.' : 'Não deu certo. Confira e tente de novo.'
  if (!data || typeof data !== 'object') return { message: fallback, fields: {} }
  const obj = data as Record<string, unknown>
  const fields: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (Array.isArray(value)) fields[key] = value.map(String)
    else if (typeof value === 'string' && key !== 'detail') fields[key] = [value]
  }
  const detail = typeof obj.detail === 'string' ? obj.detail : Array.isArray(obj.detail) ? String(obj.detail[0]) : ''
  const first = Object.values(fields)[0]?.[0]
  return { message: detail || first || fallback, fields }
}

export async function request<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  let res: Response
  try {
    res = await raw(method, path, body)
  } catch {
    throw new ApiError(0, 'Sem conexão. Confira a internet e tente de novo.')
  }
  const isAuthPath = path.startsWith('/login') || path.startsWith('/refresh')
  if (res.status === 401 && retry && !isAuthPath) {
    if (await refreshSession()) return request<T>(method, path, body, false)
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const { message, fields } = messageFrom(data, res.status)
    throw new ApiError(res.status, message, fields)
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
}

export function query(params: Record<string, string | undefined | null>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v) q.set(k, v)
  const s = q.toString()
  return s ? `?${s}` : ''
}

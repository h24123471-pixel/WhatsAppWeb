export function normalizeBaseUrl(input: string): string {
  let url = input.trim()
  if (!url) return ''
  // Scheme-less addresses are remote until proven otherwise, so they use HTTPS.
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  return url.replace(/\/+$/, '')
}

/** True for names that resolve to the local machine rather than a network host. */
export function isLoopbackHostname(hostname: string): boolean {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '')
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host === '::1' || host === '0:0:0:0:0:0:0:1') return true
  if (!host.startsWith('127.')) return false
  const parts = host.split('.')
  return parts.length >= 2 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)
}

/** True when the URL is HTTP or WS to a host other than loopback. */
export function isRemoteInsecureHttp(baseUrl: string): boolean {
  if (!baseUrl) return false
  try {
    const url = new URL(baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'ws:') return false
    return !isLoopbackHostname(url.hostname)
  } catch {
    return false
  }
}

/**
 * Credentials must not ride a remote cleartext connection unless the operator
 * opts in. Loopback HTTP stays allowed so a local gowa server can be used.
 */
export function refusesInsecureCredentials(
  baseUrl: string,
  hasCredentials: boolean,
  allowInsecureHttp: boolean,
): boolean {
  if (allowInsecureHttp) return false
  let url: URL
  try {
    url = new URL(baseUrl)
  } catch {
    return hasCredentials
  }
  const embedded = Boolean(url.username || url.password)
  if (!hasCredentials && !embedded) return false
  if (url.protocol === 'https:' || url.protocol === 'wss:') return false
  if (url.protocol !== 'http:' && url.protocol !== 'ws:') return true
  return !isLoopbackHostname(url.hostname)
}

export function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`
}

/**
 * Re-root an absolute URL returned by the server (e.g. qr_link) onto the
 * configured base URL. The server builds such URLs from the Host header, which
 * is wrong behind proxies, and they never include a client-side prefix like
 * the /gowa dev proxy. serverBasePath is APP_BASE_PATH as reported by
 * GET /app/info; it is stripped before joining because the base URL already
 * points at the server root.
 */
export function rerootServerUrl(baseUrl: string, serverUrl: string, serverBasePath = ''): string {
  const raw = typeof serverUrl === 'string' ? serverUrl.trim() : ''
  if (!raw) return baseUrl.replace(/\/+$/, '')

  let path: string
  try {
    const parsed = new URL(raw)
    path = `${parsed.pathname}${parsed.search}`
  } catch {
    path = raw
  }
  const cleanBasePath = typeof serverBasePath === 'string' ? serverBasePath.trim() : ''
  if (cleanBasePath && path.startsWith(cleanBasePath)) {
    path = path.slice(cleanBasePath.length)
  }
  return joinUrl(baseUrl, path)
}

export function toWebSocketUrl(baseUrl: string, params: Record<string, string>): string {
  const httpUrl = new URL(joinUrl(baseUrl, 'ws'))
  const protocol = httpUrl.protocol === 'https:' ? 'wss:' : 'ws:'
  const wsUrl = new URL(`${protocol}${httpUrl.toString().slice(httpUrl.protocol.length)}`)
  for (const [key, value] of Object.entries(params)) {
    if (value) wsUrl.searchParams.set(key, value)
  }
  return wsUrl.toString()
}

/** React Native has no browser page origin; return empty string. */
export function sameOriginBaseUrl(): string {
  return ''
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function encodeBase64Ascii(binary: string): string {
  const btoa = (globalThis as typeof globalThis & { btoa?: (data: string) => string }).btoa
  if (typeof btoa === 'function') {
    return btoa(binary)
  }
  let out = ''
  for (let i = 0; i < binary.length; i += 3) {
    const c0 = binary.charCodeAt(i)
    const has1 = i + 1 < binary.length
    const has2 = i + 2 < binary.length
    const c1 = has1 ? binary.charCodeAt(i + 1) : 0
    const c2 = has2 ? binary.charCodeAt(i + 2) : 0

    out += BASE64_CHARS[c0 >> 2]
    out += BASE64_CHARS[((c0 & 0x03) << 4) | (c1 >> 4)]
    out += has1 ? BASE64_CHARS[((c1 & 0x0f) << 2) | (c2 >> 6)] : '='
    out += has2 ? BASE64_CHARS[c2 & 0x3f] : '='
  }
  return out
}

export function b64encode(text: string): string {
  const bytes: number[] = []
  for (let i = 0; i < text.length; i += 1) {
    let codePoint = text.charCodeAt(i)
    if (codePoint >= 0xd800 && codePoint <= 0xdbff) {
      const next = text.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00)
        i += 1
      } else {
        codePoint = 0xfffd
      }
    } else if (codePoint >= 0xdc00 && codePoint <= 0xdfff) {
      codePoint = 0xfffd
    }

    if (codePoint < 0x80) {
      bytes.push(codePoint)
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f))
    } else if (codePoint < 0x10000) {
      bytes.push(0xe0 | (codePoint >> 12), 0x80 | ((codePoint >> 6) & 0x3f), 0x80 | (codePoint & 0x3f))
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      )
    }
  }
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return encodeBase64Ascii(binary)
}

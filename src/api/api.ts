export const BACKEND_URL = 'https://whatsappweb-api-production.up.railway.app'

export function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, '')
}

export function getApiBaseUrl(): string {
  return normalizeBaseUrl(BACKEND_URL)
}

import { formFields, type ApiRequest, type NativeFormFile } from '../api/request'
import { joinUrl } from './url'

const MASK = '••••••••'
const INDENT = '  '

export interface CurlOptions {
  baseUrl: string
  username?: string | null
  password?: string | null
  deviceId?: string | null
  revealSecrets: boolean
}

export function shellQuote(value: string): string {
  return `'${value.replaceAll("'", "'\\''")}'`
}

function isUploadFile(value: unknown): value is File | NativeFormFile {
  if (typeof File !== 'undefined' && value instanceof File) return true
  return (
    typeof value === 'object' &&
    value !== null &&
    'uri' in value &&
    typeof (value as NativeFormFile).uri === 'string'
  )
}

function getUploadFilename(file: File | NativeFormFile): string {
  if ('name' in file && typeof file.name === 'string' && file.name.length > 0) {
    return file.name
  }
  if ('uri' in file && typeof file.uri === 'string') {
    const parts = file.uri.split('/')
    return parts[parts.length - 1] || 'upload.bin'
  }
  return 'upload.bin'
}

export function toCurl(request: ApiRequest, opts: CurlOptions): string {
  const parts = [`curl -X ${request.method} ${shellQuote(joinUrl(opts.baseUrl, request.path))}`]

  if (opts.username && opts.password) {
    const password = opts.revealSecrets ? opts.password : MASK
    parts.push(`-u ${shellQuote(`${opts.username}:${password}`)}`)
  }
  if (opts.deviceId) {
    parts.push(`-H ${shellQuote(`X-Device-Id: ${encodeURIComponent(opts.deviceId)}`)}`)
  }
  if (request.json) {
    parts.push(`-H 'Content-Type: application/json'`)
    const body = JSON.stringify(request.json, null, 2).replaceAll('\n', `\n${INDENT}`)
    parts.push(`-d ${shellQuote(body)}`)
  }
  for (const [key, value] of formFields(request.form ?? {})) {
    if (isUploadFile(value)) {
      const filename = getUploadFilename(value)
      parts.push(`-F ${shellQuote(`${key}=@${curlMultipartFilename(filename)}`)}`)
    } else {
      // --form-string keeps a leading < or @ as text instead of a local file read.
      parts.push(`--form-string ${shellQuote(`${key}=${value}`)}`)
    }
  }
  return parts.join(` \\\n${INDENT}`)
}

function curlMultipartFilename(filename: string): string {
  const escaped = filename.replaceAll('\\', '\\\\').replaceAll('"', '\\"')
  return `"${escaped}"`
}

export function hasFileField(request: ApiRequest): boolean {
  return formFields(request.form ?? {}).some(([, value]) => isUploadFile(value))
}

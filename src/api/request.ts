import { http, results } from '../lib/http'

export interface NativeFormFile {
  uri: string
  name?: string
  type?: string
}

export type FormValue = string | number | boolean | File | NativeFormFile | number[]

/**
 * A request described rather than sent. Endpoints build one of these so the
 * same value can be executed and rendered as a shell command, which keeps the
 * two from drifting apart.
 */
export interface ApiRequest {
  method: 'POST'
  path: string
  json?: Record<string, unknown>
  form?: Record<string, FormValue | undefined | null>
}

/** Drop undefined/empty optional fields so the server sees only what was set. */
export function clean(payload: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(payload)) {
    if (value === undefined || value === '') continue
    out[key] = value
  }
  return out
}

type FormScalar = Exclude<FormValue, number[]>

function isNativeFormFile(value: unknown): value is NativeFormFile {
  return (
    typeof value === 'object' &&
    value !== null &&
    'uri' in value &&
    typeof (value as NativeFormFile).uri === 'string'
  )
}

/**
 * Fields that survive into the multipart body, with an array spread into one
 * repeated field per item. Shared with the cURL renderer.
 */
export function formFields(form: NonNullable<ApiRequest['form']>): [string, FormScalar][] {
  return Object.entries(form)
    .filter(
      (entry): entry is [string, FormValue] =>
        entry[1] !== undefined && entry[1] !== null && entry[1] !== '',
    )
    .flatMap(([key, value]): [string, FormScalar][] =>
      Array.isArray(value) ? value.map((item) => [key, item]) : [[key, value]],
    )
}

function toFormData(form: NonNullable<ApiRequest['form']>): FormData {
  const data = new FormData()
  for (const [key, value] of formFields(form)) {
    if (typeof File !== 'undefined' && value instanceof File) {
      data.append(key, value)
    } else if (isNativeFormFile(value)) {
      data.append(key, {
        uri: value.uri,
        name: value.name ?? 'upload.bin',
        type: value.type ?? 'application/octet-stream',
      } as unknown as Blob)
    } else {
      data.append(key, String(value))
    }
  }
  return data
}

/** Send a described request and unwrap the gowa envelope. */
export function exec<T>(request: ApiRequest): Promise<T> {
  const body = request.form ? toFormData(request.form) : request.json
  return results<T>(http.post(request.path, body))
}

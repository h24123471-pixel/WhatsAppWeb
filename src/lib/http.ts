import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { getApiBaseUrl } from '../api/api'
import type { ResponseData } from '../api/types'
import { basicAuthHeader, toApiError, TransportGuardError } from './api-error'
import { hasBasicCredentials, useConnection } from '../stores/connection'
import { useDeviceStore } from '../stores/device'
import { refusesInsecureCredentials } from './url'

export const http = axios.create({ timeout: 45_000 })

type GuardedConfig = InternalAxiosRequestConfig & { gowaConnectionId?: string | null }

http.interceptors.request.use(
  (config: InternalAxiosRequestConfig): GuardedConfig => {
    const { baseUrl, username, password, allowInsecureHttp, connectionId } =
      useConnection.getState()
    const effectiveBaseUrl = (baseUrl || getApiBaseUrl()).replace(/\/+$/, '')
    const hasCredentials = hasBasicCredentials(username, password)
    if (
      effectiveBaseUrl &&
      refusesInsecureCredentials(effectiveBaseUrl, hasCredentials, allowInsecureHttp)
    ) {
      throw new TransportGuardError(
        'INSECURE_TRANSPORT',
        'Refusing to send credentials over insecure HTTP',
      )
    }
    const guarded = config as GuardedConfig
    guarded.baseURL = effectiveBaseUrl
    guarded.gowaConnectionId = connectionId
    if (username && password && !guarded.headers.Authorization) {
      guarded.headers.Authorization = basicAuthHeader(username, password)
    }
    const deviceId = useDeviceStore.getState().selectedDeviceId
    if (deviceId && !guarded.headers['X-Device-Id']) {
      guarded.headers['X-Device-Id'] = encodeURIComponent(deviceId)
    }
    return guarded
  },
  (error: unknown) => {
    throw error
  },
  { synchronous: true },
)

http.interceptors.response.use(
  (response: AxiosResponse) => {
    const sentAs = (response.config as GuardedConfig).gowaConnectionId ?? null
    const currentConnectionId = useConnection.getState().connectionId ?? null
    if (sentAs !== null && currentConnectionId !== null && sentAs !== currentConnectionId) {
      return Promise.reject(
        new TransportGuardError(
          'STALE_CONNECTION',
          'Connection changed before the response arrived',
        ),
      )
    }
    return response
  },
  async (error: unknown) => {
    if (error instanceof TransportGuardError) return Promise.reject(error)
    if (axios.isAxiosError(error)) {
      const axiosErr = error as AxiosError<unknown>
      if (axiosErr.response && typeof axiosErr.response.data === 'string') {
        try {
          axiosErr.response.data = JSON.parse(axiosErr.response.data) as unknown
        } catch {
          // Si JSON (mfano plain text ya Basic Auth); status bado inatumika.
        }
      }
    }
    const apiError = toApiError(error)
    // gowa also answers 401 AUTHENTICATION_ERROR when the selected device is not
    // connected or logged in; that says nothing about the dashboard's credentials.
    if (apiError.status === 401 && apiError.code !== 'AUTHENTICATION_ERROR') {
      useConnection.getState().markUnauthorized()
    }
    return Promise.reject(apiError)
  },
)

/** Unwrap the gowa envelope {code, message, results}. */
export async function results<T>(request: Promise<AxiosResponse<ResponseData<T>>>): Promise<T> {
  const response = await request
  return response.data.results as T
}

export async function envelope<T>(
  request: Promise<AxiosResponse<ResponseData<T>>>,
): Promise<ResponseData<T>> {
  const response = await request
  return response.data
}

import { Platform, ToastAndroid } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { toApiError } from '../lib/api-error'

export type ActionToastKind = 'success' | 'error'

export interface ActionNotifyPayload {
  kind: ActionToastKind
  message: string
}

function showNativeToast(message: string) {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT)
  }
}

/**
 * Wraps a mutation with native feedback on success/error used by action forms.
 * Uses Android ToastAndroid by default and optionally forwards notifications to
 * a custom listener (e.g. a native banner/toast store).
 */
export function useActionMutation<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  options?: {
    successMessage?: string | ((data: TData) => string)
    onSuccess?: (data: TData, vars: TVars) => void
    onError?: (error: unknown, message: string, vars: TVars) => void
    onNotify?: (notification: ActionNotifyPayload) => void
  },
) {
  return useMutation<TData, unknown, TVars>({
    mutationFn,
    onSuccess: (data, vars) => {
      const message =
        typeof options?.successMessage === 'function'
          ? options.successMessage(data)
          : (options?.successMessage ?? 'Done')
      showNativeToast(message)
      options?.onNotify?.({ kind: 'success', message })
      options?.onSuccess?.(data, vars)
    },
    onError: (error, vars) => {
      const message = toApiError(error).message
      showNativeToast(message)
      options?.onNotify?.({ kind: 'error', message })
      options?.onError?.(error, message, vars)
    },
  })
}

export type WsEventCode =
  | 'LOGIN_SUCCESS'
  | 'LIST_DEVICES'
  | 'DEVICE_REMOVED'
  | 'DEVICE_LOGGED_OUT'
  | 'DEVICE_STREAM_REPLACED'
  | 'DEVICE_TEMPORARY_BAN'
  | 'DEVICE_REACHOUT_TIMELOCK'
  | 'PASSKEY_REQUEST'
  | 'PASSKEY_CONFIRMATION'
  | 'PASSKEY_ERROR'
  | 'DEVICE_WEBHOOK_UPDATED'
  | 'DEVICE_WEBHOOK_CONFIG_UPDATED'
  | 'MESSAGE'
  | 'NEW_MESSAGE'
  | 'INCOMING_MESSAGE'
  | 'MESSAGE_RECEIVED'
  | 'MESSAGE_SENT'
  | 'MESSAGE_UPDATED'
  | 'MESSAGE_DELETED'
  | 'CHAT_UPDATED'
  | 'CHAT_MESSAGE'
  | 'CHAT_LIST_UPDATED'
  | (string & {})

export interface WsEvent {
  code: WsEventCode
  message: string
  result: unknown
}

type Handler = (event: WsEvent) => void

const handlers = new Set<Handler>()

export function isMessageOrChatEvent(code: string): boolean {
  const normalized = code.toUpperCase()
  return (
    normalized.includes('MESSAGE') ||
    normalized.includes('MSG') ||
    normalized.includes('CHAT')
  )
}

export function onWsEvent(handler: Handler): () => void {
  handlers.add(handler)
  return () => handlers.delete(handler)
}

export function emitWsEvent(event: WsEvent): void {
  for (const handler of handlers) handler(event)
}

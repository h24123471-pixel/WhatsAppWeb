import { useSyncExternalStore } from 'react'
import { backoffDelay } from '../lib/backoff'
import { emitWsEvent, type WsEvent } from '../lib/events'
import { b64encode, refusesInsecureCredentials, toWebSocketUrl } from '../lib/url'
import { hasBasicCredentials, useConnection } from '../stores/connection'

export type WsStatus = 'disconnected' | 'connecting' | 'connected'

type WsState = { status: WsStatus }
type WsListener = () => void

let wsState: WsState = { status: 'disconnected' }
const wsListeners = new Set<WsListener>()

function subscribeWs(listener: WsListener): () => void {
  wsListeners.add(listener)
  return () => wsListeners.delete(listener)
}

function setWsState(next: Partial<WsState>): void {
  wsState = { ...wsState, ...next }
  wsListeners.forEach((listener) => listener())
}

type WsStoreHook = {
  <T = WsState>(selector?: (state: WsState) => T): T
  setState: (next: Partial<WsState>) => void
}

export const useWsStore: WsStoreHook = Object.assign(
  function useWsStore<T = WsState>(selector: (state: WsState) => T = ((state) => state as T)): T {
    const state = useSyncExternalStore(subscribeWs, () => wsState, () => wsState)
    return selector(state)
  },
  { setState: setWsState },
)

type TimeoutHandle = ReturnType<typeof setTimeout>

class WsClient {
  private socket: WebSocket | null = null
  private reconnectTimer: TimeoutHandle | null = null
  private attempt = 0
  private desired = false
  private url = ''

  /** Reconcile the socket with the current connection + device selection. */
  sync(): void {
    const { status, baseUrl, username, password, allowInsecureHttp } = useConnection.getState()

    if (status !== 'connected' || !baseUrl) {
      this.stop()
      return
    }
    if (
      refusesInsecureCredentials(
        baseUrl,
        hasBasicCredentials(username, password),
        allowInsecureHttp,
      )
    ) {
      this.stop()
      return
    }

    const url = toWebSocketUrl(baseUrl, {
      device_id: '',
      authorization: username && password ? b64encode(`${username}:${password}`) : '',
    })
    if (url === this.url && this.desired) return

    this.url = url
    this.desired = true
    this.attempt = 0
    this.reopen()
  }

  stop(): void {
    this.desired = false
    this.url = ''
    this.clearTimer()
    this.closeSocket()
    useWsStore.setState({ status: 'disconnected' })
  }

  fetchDevices(): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ code: 'FETCH_DEVICES' }))
    }
  }

  private reopen(): void {
    this.clearTimer()
    this.closeSocket()
    if (!this.desired) return

    useWsStore.setState({ status: 'connecting' })
    const socket = new WebSocket(this.url)
    this.socket = socket

    socket.onopen = () => {
      if (socket !== this.socket) return
      this.attempt = 0
      useWsStore.setState({ status: 'connected' })
      this.fetchDevices()
    }

    socket.onmessage = (message) => {
      try {
        if (typeof message.data !== 'string') return
        const event = JSON.parse(message.data) as WsEvent
        if (event && typeof event.code === 'string') emitWsEvent(event)
      } catch {
        // non-JSON frames are ignored
      }
    }

    socket.onclose = () => {
      if (socket !== this.socket) return
      this.socket = null
      if (!this.desired) return
      useWsStore.setState({ status: 'connecting' })
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect(): void {
    this.clearTimer()
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.reopen()
    }, backoffDelay(this.attempt++))
  }

  private clearTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  private closeSocket(): void {
    if (this.socket) {
      const socket = this.socket
      this.socket = null
      socket.onopen = socket.onmessage = socket.onclose = null
      socket.close()
    }
  }
}

export const wsClient = new WsClient()

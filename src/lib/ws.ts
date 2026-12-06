import { useSyncExternalStore } from 'react'
import { backoffDelay } from '../lib/backoff'
import { emitWsEvent, type WsEvent } from '../lib/events'
import { b64encode, refusesInsecureCredentials, toWebSocketUrl } from '../lib/url'
import { hasBasicCredentials, useConnection } from '../stores/connection'
import { useDeviceStore } from '../stores/device'

export type WsStatus = 'disconnected' | 'connecting' | 'connected'

export type WsState = {
  status: WsStatus
  activeDeviceId: string | null
  lastConnectedAt: number | null
  reconnectCount: number
}

type WsListener = () => void

let wsState: WsState = {
  status: 'disconnected',
  activeDeviceId: null,
  lastConnectedAt: null,
  reconnectCount: 0,
}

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
  private hasConnectedOnce = false
  private desired = false
  private url = ''
  private boundDeviceId: string | null = null

  /** Reconcile the socket with the current connection + selected device. */
  sync(): void {
    const { status, baseUrl, username, password, allowInsecureHttp, setNetworkOnline } =
      useConnection.getState()
    const selectedDeviceId = useDeviceStore.getState().selectedDeviceId?.trim() || ''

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
      device_id: selectedDeviceId,
      authorization: username && password ? b64encode(`${username}:${password}`) : '',
    })

    if (url === this.url && this.desired) {
      if (this.boundDeviceId !== (selectedDeviceId || null)) {
        this.boundDeviceId = selectedDeviceId || null
        setWsState({ activeDeviceId: this.boundDeviceId })
        this.subscribeToDevice(this.boundDeviceId)
      }
      return
    }

    this.url = url
    this.boundDeviceId = selectedDeviceId || null
    this.desired = true
    this.attempt = 0
    setNetworkOnline(true)
    setWsState({ activeDeviceId: this.boundDeviceId })
    this.reopen()
  }

  stop(): void {
    this.desired = false
    this.url = ''
    this.boundDeviceId = null
    this.clearTimer()
    this.closeSocket()
    setWsState({
      status: 'disconnected',
      activeDeviceId: null,
    })
  }

  sendJson(payload: Record<string, unknown>): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    try {
      this.socket.send(JSON.stringify(payload))
      return true
    } catch {
      return false
    }
  }

  fetchDevices(): void {
    this.sendJson({
      code: 'FETCH_DEVICES',
      device_id: this.boundDeviceId ?? '',
    })
  }

  subscribeToDevice(deviceId: string | null): void {
    if (!deviceId) return
    this.sendJson({
      code: 'SUBSCRIBE_DEVICE',
      device_id: deviceId,
    })
  }

  /** Request catch-up sync for the active device after connect or reconnect. */
  syncActiveDevice(isReconnect = false): void {
    const deviceId =
      useDeviceStore.getState().selectedDeviceId?.trim() || this.boundDeviceId || ''

    this.fetchDevices()

    if (deviceId) {
      this.sendJson({
        code: 'SYNC_DEVICE_STATE',
        device_id: deviceId,
        is_reconnect: isReconnect,
      })
      this.sendJson({
        code: 'SYNC_CHATS',
        device_id: deviceId,
        is_reconnect: isReconnect,
      })
    }

    emitWsEvent({
      code: isReconnect ? 'WS_RECONNECTED' : 'WS_CONNECTED',
      message: isReconnect ? 'WebSocket reconnected' : 'WebSocket connected',
      result: {
        device_id: deviceId || null,
        is_reconnect: isReconnect,
        synced_at: Date.now(),
      },
    })
  }

  private reopen(): void {
    this.clearTimer()
    this.closeSocket()
    if (!this.desired) return

    setWsState({
      status: 'connecting',
      activeDeviceId: this.boundDeviceId,
    })

    const socket = new WebSocket(this.url)
    this.socket = socket

    socket.onopen = () => {
      if (socket !== this.socket) return
      const isReconnect = this.hasConnectedOnce
      this.hasConnectedOnce = true
      this.attempt = 0

      useConnection.getState().setNetworkOnline(true)
      setWsState({
        status: 'connected',
        activeDeviceId: this.boundDeviceId,
        lastConnectedAt: Date.now(),
        reconnectCount: isReconnect ? wsState.reconnectCount + 1 : wsState.reconnectCount,
      })

      this.syncActiveDevice(isReconnect)
    }

    socket.onmessage = (message) => {
      try {
        if (typeof message.data !== 'string') return
        const event = JSON.parse(message.data) as WsEvent
        if (event && typeof event.code === 'string') {
          emitWsEvent({
            ...event,
            code: event.code.toUpperCase(),
          })
        }
      } catch {
        // non-JSON frames are ignored
      }
    }

    socket.onclose = () => {
      if (socket !== this.socket) return
      this.socket = null
      if (!this.desired) return
      useConnection.getState().setNetworkOnline(false)
      setWsState({ status: 'connecting' })
      this.scheduleReconnect()
    }

    socket.onerror = () => {
      if (socket !== this.socket) return
      useConnection.getState().setNetworkOnline(false)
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
      socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null
      socket.close()
    }
  }
}

export const wsClient = new WsClient()

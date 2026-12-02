import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import * as devicesApi from '@/api/devices'
import type { RegistryDevice } from '@/api/types'
import { toApiError } from '@/lib/api-error'
import { useConnection } from '@/stores/connection'
import { useDeviceStore } from '@/stores/device'

function generateAutoDeviceId(): string {
  const token =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 10)
      : Math.random().toString(36).slice(2, 12)
  return `dev-${token}`
}

function isDeviceLinked(dev: unknown): boolean {
  if (!dev || typeof dev !== 'object') return false
  const record = dev as Record<string, unknown>
  return Boolean(
    record.logged_in === true ||
      record.is_logged_in === true ||
      record.connected === true ||
      record.state === 'logged_in' ||
      record.state === 'connected',
  )
}

async function fetchAllDevices(): Promise<RegistryDevice[]> {
  try {
    const raw = await devicesApi.listDevices()
    return Array.isArray(raw) ? raw : []
  } catch {
    return []
  }
}

async function checkDeviceIsLoggedIn(deviceId: string): Promise<boolean> {
  try {
    const status = await devicesApi.deviceStatus(deviceId)
    return isDeviceLinked(status)
  } catch {
    return false
  }
}

export default function Loda() {
  const navigate = useNavigate()
  const selectDevice = useDeviceStore((s) => s.selectDevice)
  const bootConnection = useConnection((s) => s.boot)
  const startedRef = useRef(false)

  const [progress, setProgress] = useState(15)

  const runLoader = useCallback(async () => {
    if (startedRef.current) return
    startedRef.current = true

    setProgress(20)

    try {
      await bootConnection()
      setProgress(45)

      const allDevices = await fetchAllDevices()

      // 1. Angalia kama kuna device yoyote iliyounganishwa (logged in)
      const linkedDevice = allDevices.find((d) => isDeviceLinked(d))
      if (linkedDevice?.id) {
        const confirmed = await checkDeviceIsLoggedIn(linkedDevice.id)
        if (confirmed || isDeviceLinked(linkedDevice)) {
          selectDevice(linkedDevice.id)
          setProgress(85)
          await new Promise((r) => window.setTimeout(r, 200))
          setProgress(100)
          await new Promise((r) => window.setTimeout(r, 200))
          navigate('/chats', { replace: true })
          return
        }
      }

      // 2. Hakuna device iliyo-link: tumia device iliyopo au iliyochaguliwa kwanza kabla ya kuunda mpya
      const currentSelectedId = useDeviceStore.getState().selectedDeviceId
      const existingCandidateId =
        (currentSelectedId && allDevices.some((d) => d.id === currentSelectedId)
          ? currentSelectedId
          : null) ||
        allDevices[0]?.id ||
        null

      setProgress(62)

      let targetDeviceId = existingCandidateId

      if (!targetDeviceId) {
        const generatedId = generateAutoDeviceId()
        const created = await devicesApi.addDevice({ device_id: generatedId })
        targetDeviceId = created?.id || generatedId
      }

      selectDevice(targetDeviceId)

      // Haijai 100% kwa sababu bado haja-pair (QR au Phone Pairing Code)
      setProgress(70)
      await new Promise((r) => window.setTimeout(r, 250))
      navigate('/login/qr', { replace: true })
    } catch (err) {
      const msg = toApiError(err).message
      if (!msg.toLowerCase().includes('connection changed')) {
        toast.error(msg)
      }
      setProgress(70)
      window.setTimeout(() => {
        navigate('/login/qr', { replace: true })
      }, 300)
    }
  }, [bootConnection, navigate, selectDevice])

  useEffect(() => {
    void runLoader()
  }, [runLoader])

  const clampedProgress = Math.min(100, Math.max(0, progress))

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[#f7f8fa] font-sans select-none overflow-hidden">
      <div className="flex flex-col items-center w-full max-w-[340px] px-5">
        {/* Nembo ya WhatsApp */}
        <svg
          className="w-[52px] h-[52px] fill-[#d1d7db] mb-6"
          viewBox="0 0 39 39"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path d="M19.5 3C10.4 3 3 10.4 3 19.5c0 2.9.8 5.7 2.2 8.2L3 36l8.5-2.2c2.4 1.3 5.1 2 8 2 9.1 0 16.5-7.4 16.5-16.5S28.6 3 19.5 3zm0 29.8c-2.5 0-4.9-.7-7-1.9l-.5-.3-5.1 1.3 1.4-4.9-.3-.5c-1.4-2.1-2.1-4.6-2.1-7.1 0-7.4 6.1-13.5 13.5-13.5s13.5 6.1 13.5 13.5-6 13.4-13.4 13.4zm7.4-10.1c-.4-.2-2.4-1.2-2.8-1.3-.4-.1-.6-.2-.9.2-.3.4-1 1.3-1.3 1.6-.2.3-.5.3-.9.1-.4-.2-1.7-.6-3.3-2-1.2-1.1-2-2.4-2.3-2.8-.2-.4 0-.6.2-.8.2-.2.4-.5.6-.7.2-.2.3-.4.4-.7.1-.3.1-.5 0-.7-.1-.2-.9-2.2-1.3-3-.3-.8-.7-.7-.9-.7h-.8c-.3 0-.7.1-1.1.5-.4.4-1.5 1.4-1.5 3.5s1.5 4.1 1.7 4.4c.2.3 3 4.5 7.2 6.3 1 .4 1.8.7 2.4.9 1 .3 1.9.3 2.6.2.8-.1 2.4-1 2.8-1.9.3-.9.3-1.7.2-1.9-.1-.2-.4-.3-.8-.5z" />
        </svg>

        <div className="text-[18px] font-normal text-[#41525d] mb-[26px] tracking-[0.2px]">
          WhatsApp
        </div>

        {/* Mstari wa wino wa kijani unaojaa kimya kimya */}
        <div className="w-full h-[3px] bg-[#e9edef] rounded-[2px] overflow-hidden mb-7 relative">
          <div
            className="h-full bg-[#00a884] rounded-[2px] transition-all duration-300 ease-out"
            style={{ width: `${clampedProgress}%` }}
          />
        </div>

        {/* Maelezo ya usalama chini */}
        <div className="flex items-center gap-1.5 text-[13px] text-[#8696a0]">
          <svg
            className="w-3 h-3 fill-[#8696a0]"
            viewBox="0 0 12 16"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path d="M9.5 6h-.7V4.3C8.8 2.5 7.4 1 5.6 1 3.8 1 2.4 2.5 2.4 4.3V6h-.7C.8 6 0 6.8 0 7.7v5.6C0 14.2.8 15 1.7 15h7.8c.9 0 1.7-.8 1.7-1.7V7.7C11.2 6.8 10.4 6 9.5 6zM3.8 4.3c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8V6H3.8V4.3zm5.9 9c0 .2-.1.3-.2.3H1.7c-.1 0-.2-.1-.2-.3V7.7c0-.2.1-.3.2-.3h7.8c.1 0 .2.1.2.3v5.6z" />
          </svg>
          <span>from Apex</span>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useMemo } from 'react'
import { Smartphone } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useDevices } from '@/hooks/use-devices'
import { cn } from '@/lib/utils'
import { useDeviceStore } from '@/stores/device'
import type { DeviceState, RegistryDevice } from '@/api/types'

const stateDots: Record<DeviceState, string> = {
  logged_in: 'bg-emerald-500',
  connected: 'bg-sky-500',
  connecting: 'bg-amber-500',
  disconnected: 'bg-muted-foreground/40',
}

function isConnectedDevice(device: RegistryDevice): boolean {
  return device.state === 'logged_in' || device.state === 'connected'
}

export function DeviceSwitcher() {
  const { data: devices } = useDevices()
  const selectedDeviceId = useDeviceStore((state) => state.selectedDeviceId)
  const selectDevice = useDeviceStore((state) => state.selectDevice)

  const visibleDevices = useMemo(() => {
    if (!devices?.length) return []

    const nonAutoDevices = devices.filter(
      (device) => !device.id.startsWith('dev-') || isConnectedDevice(device),
    )

    const pool = nonAutoDevices.length ? nonAutoDevices : devices

    return [...pool].sort((a, b) => Number(isConnectedDevice(b)) - Number(isConnectedDevice(a)))
  }, [devices])

  useEffect(() => {
    if (!visibleDevices.length) return

    const selectedStillVisible = visibleDevices.some((device) => device.id === selectedDeviceId)
    if (selectedStillVisible) return

    const preferred = visibleDevices.find(isConnectedDevice) ?? visibleDevices[0]
    if (preferred && preferred.id !== selectedDeviceId) {
      selectDevice(preferred.id)
    }
  }, [visibleDevices, selectedDeviceId, selectDevice])

  if (!visibleDevices.length) return null

  return (
    <Select value={selectedDeviceId ?? undefined} onValueChange={selectDevice}>
      <SelectTrigger size="sm" className="w-36 sm:w-44 md:w-56">
        <Smartphone className="text-muted-foreground size-4 shrink-0" />
        <SelectValue placeholder="Select device" />
      </SelectTrigger>
      <SelectContent>
        {visibleDevices.map((device) => (
          <SelectItem key={device.id} value={device.id}>
            <span className={cn('size-2 shrink-0 rounded-full', stateDots[device.state])} />
            <span className="truncate">{device.display_name || device.id}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export function resolveDeviceInitial(label: string | null | undefined): string {
  return (label || 'W').trim().slice(0, 1).toUpperCase() || 'W'
}

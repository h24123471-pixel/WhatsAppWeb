import { mergeByKey, readBucket, writeBucket } from './device-sync-storage'

export type ProfileKind = 'dm' | 'group' | 'channel' | 'contact' | 'unknown'

export interface SyncedProfile {
  jid: string
  kind?: ProfileKind
  name?: string
  pushName?: string
  avatarUrl?: string
  about?: string
  verified?: boolean
  updatedAt: number
}

type ProfileListener = (deviceId: string, jid: string, profile: SyncedProfile) => void

const memoryProfileCache = new Map<string, SyncedProfile>()
const hydratedDevices = new Set<string>()
const hydratePromises = new Map<string, Promise<Record<string, SyncedProfile>>>()
const writeTimers = new Map<string, ReturnType<typeof setTimeout>>()
const listeners = new Set<ProfileListener>()

function nonEmpty(value?: string | null): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export function normalizeProfileJid(jid: string): string {
  const raw = (jid || '').trim().toLowerCase()
  if (!raw) return ''
  // Ondoa suffix ya multi-device kama :0, :12 kabla ya @
  const atIdx = raw.indexOf('@')
  if (atIdx <= 0) return raw
  const userPart = raw.slice(0, atIdx).split(':')[0]
  const domainPart = raw.slice(atIdx)
  return `${userPart}${domainPart}`
}

export function inferProfileKind(jid: string): ProfileKind {
  const norm = normalizeProfileJid(jid)
  if (!norm) return 'unknown'
  if (norm.endsWith('@newsletter')) return 'channel'
  if (norm.endsWith('@g.us')) return 'group'
  if (norm.endsWith('@s.whatsapp.net') || norm.endsWith('@lid')) return 'dm'
  return 'contact'
}

function profileKey(deviceId: string, jid: string): string {
  const dev = (deviceId || 'default').trim()
  return `${dev}::${normalizeProfileJid(jid)}`
}

export function subscribeProfileUpdates(listener: ProfileListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function emitProfileUpdate(deviceId: string, jid: string, profile: SyncedProfile): void {
  for (const listener of listeners) {
    try {
      listener(deviceId, jid, profile)
    } catch {
      // Usivunje listener zingine
    }
  }
}

export function getCachedProfile(deviceId: string, jid: string): SyncedProfile | undefined {
  const norm = normalizeProfileJid(jid)
  if (!norm) return undefined
  return memoryProfileCache.get(profileKey(deviceId, norm))
}

export function getBestDisplayName(
  profile?: Partial<SyncedProfile> | null,
  fallback?: string,
): string | undefined {
  return (
    nonEmpty(profile?.name) ??
    nonEmpty(profile?.pushName) ??
    nonEmpty(fallback)
  )
}

export async function loadStoredProfiles(
  deviceId: string,
  force = false,
): Promise<Record<string, SyncedProfile>> {
  const dev = (deviceId || 'default').trim()
  if (!force && hydratedDevices.has(dev)) {
    const out: Record<string, SyncedProfile> = {}
    const prefix = `${dev}::`
    for (const [k, v] of memoryProfileCache.entries()) {
      if (k.startsWith(prefix)) out[v.jid] = v
    }
    return out
  }

  const existingPromise = hydratePromises.get(dev)
  if (existingPromise) return existingPromise

  const promise = (async () => {
    const list = await readBucket<SyncedProfile[]>('profiles', dev, 'map', [])
    const out: Record<string, SyncedProfile> = {}

    for (const item of list) {
      const norm = normalizeProfileJid(item?.jid || '')
      if (!norm) continue

      const existing = memoryProfileCache.get(profileKey(dev, norm))
      const merged: SyncedProfile = {
        jid: norm,
        kind: item.kind ?? existing?.kind ?? inferProfileKind(norm),
        name: nonEmpty(item.name) ?? existing?.name,
        pushName: nonEmpty(item.pushName) ?? existing?.pushName,
        avatarUrl: nonEmpty(item.avatarUrl) ?? existing?.avatarUrl,
        about: nonEmpty(item.about) ?? existing?.about,
        verified: item.verified ?? existing?.verified,
        updatedAt: Math.max(item.updatedAt || 0, existing?.updatedAt || 0),
      }

      out[norm] = merged
      memoryProfileCache.set(profileKey(dev, norm), merged)
    }

    hydratedDevices.add(dev)
    hydratePromises.delete(dev)
    return out
  })()

  hydratePromises.set(dev, promise)
  return promise
}

function scheduleDevicePersist(deviceId: string): void {
  const dev = (deviceId || 'default').trim()
  const timerKey = `profiles:${dev}`
  const existingTimer = writeTimers.get(timerKey)
  if (existingTimer) clearTimeout(existingTimer)

  const timer = setTimeout(() => {
    const allForDevice: SyncedProfile[] = []
    const prefix = `${dev}::`

    for (const [k, v] of memoryProfileCache.entries()) {
      if (k.startsWith(prefix)) allForDevice.push(v)
    }

    void writeBucket('profiles', dev, 'map', allForDevice)
  }, 400)

  writeTimers.set(timerKey, timer)
}

export function upsertProfileLocal(
  deviceId: string,
  profile: Partial<SyncedProfile> & { jid: string },
): SyncedProfile | null {
  const norm = normalizeProfileJid(profile.jid)
  if (!norm) return null

  const dev = (deviceId || 'default').trim()
  const key = profileKey(dev, norm)
  const prev = memoryProfileCache.get(key)

  const next: SyncedProfile = {
    jid: norm,
    kind: profile.kind ?? prev?.kind ?? inferProfileKind(norm),
    name: nonEmpty(profile.name) ?? prev?.name,
    pushName: nonEmpty(profile.pushName) ?? prev?.pushName,
    avatarUrl: nonEmpty(profile.avatarUrl) ?? prev?.avatarUrl,
    about: nonEmpty(profile.about) ?? prev?.about,
    verified: profile.verified ?? prev?.verified,
    updatedAt: Date.now(),
  }

  memoryProfileCache.set(key, next)
  scheduleDevicePersist(dev)
  emitProfileUpdate(dev, norm, next)
  return next
}

export function upsertProfilesBatch(
  deviceId: string,
  profiles: Array<Partial<SyncedProfile> & { jid: string }>,
): void {
  if (!profiles.length) return
  const dev = (deviceId || 'default').trim()
  let changed = false

  for (const profile of profiles) {
    const norm = normalizeProfileJid(profile.jid)
    if (!norm) continue

    const key = profileKey(dev, norm)
    const prev = memoryProfileCache.get(key)

    const next: SyncedProfile = {
      jid: norm,
      kind: profile.kind ?? prev?.kind ?? inferProfileKind(norm),
      name: nonEmpty(profile.name) ?? prev?.name,
      pushName: nonEmpty(profile.pushName) ?? prev?.pushName,
      avatarUrl: nonEmpty(profile.avatarUrl) ?? prev?.avatarUrl,
      about: nonEmpty(profile.about) ?? prev?.about,
      verified: profile.verified ?? prev?.verified,
      updatedAt: Date.now(),
    }

    memoryProfileCache.set(key, next)
    emitProfileUpdate(dev, norm, next)
    changed = true
  }

  if (changed) {
    scheduleDevicePersist(dev)
  }
}

export function mergeProfilesIntoList(
  existing: SyncedProfile[],
  incoming: SyncedProfile[],
): SyncedProfile[] {
  return mergeByKey(
    existing as unknown as Record<string, unknown>[],
    incoming as unknown as Record<string, unknown>[],
    (p) => normalizeProfileJid(String(p.jid || '')),
  ) as unknown as SyncedProfile[]
}

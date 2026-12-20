import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FlatList,
  Image,
  InteractionManager,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, MessageSquare, Search, X } from 'lucide-react-native'
import type { AppRoute } from '../app'
import { listContacts, getUserAvatar, type ContactInfo } from '../api/user'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { toApiError } from '../lib/api-error'
import { mergeByKey, readBucket, writeBucket } from '../lib/device-sync-storage'
import { connectionPlaceholder, trackedQueryFn, usePrivateQuery } from '../lib/private-query'
import { useConnection } from '../stores/connection'

const FONT_PAGE_TITLE = 19
const FONT_PAGE_SUBTITLE = 13.5
const FONT_SECTION_LABEL = 13.5
const FONT_CONTACT_NAME = 16
const FONT_CONTACT_NUMBER = 13.5
const FONT_SEARCH_INPUT = 15.5
const FONT_AVATAR_INITIAL = 18

const AVATAR_PALETTE = [
  { bg: '#81c784', color: '#0a3312' },
  { bg: '#ce93d8', color: '#2d0b36' },
  { bg: '#ffb74d', color: '#3d2200' },
  { bg: '#ff8a65', color: '#3b1005' },
  { bg: '#ffd54f', color: '#3b2c00' },
  { bg: '#e57373', color: '#3b0a0a' },
  { bg: '#4fc3f7', color: '#062c3d' },
  { bg: '#a1887f', color: '#2b1b17' },
]

interface CleanContactItem {
  phone: string
  name: string
  rawJid: string
}

type ContactWithPhone = ContactInfo & {
  phone?: string
  phone_number?: string
  number?: string
}

// In-memory caches za haraka kuzuia AsyncStorage read kila mount
const contactsMemoryCache = new Map<string, CleanContactItem[]>()
const avatarMemoryCache = new Map<string, Record<string, string>>()
const avatarWriteTimers = new Map<string, ReturnType<typeof setTimeout>>()

function avatarStyleFor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  const item = AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
  return { backgroundColor: item.bg, color: item.color }
}

function extractPhoneNumber(contact: ContactWithPhone): string | null {
  const jid = (contact.jid || '').toLowerCase()
  if (
    !jid ||
    jid.endsWith('@lid') ||
    jid.endsWith('@g.us') ||
    jid.endsWith('@newsletter') ||
    jid.endsWith('@broadcast')
  ) {
    return null
  }

  const raw =
    contact.phone ||
    contact.phone_number ||
    contact.number ||
    contact.jid.split('@')[0]?.split(':')[0] ||
    ''

  const digits = raw.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return null

  return `+${digits}`
}

function toCleanContacts(items: ContactInfo[]): CleanContactItem[] {
  const cleaned: CleanContactItem[] = []
  for (const item of items as ContactWithPhone[]) {
    const phone = extractPhoneNumber(item)
    if (!phone) continue
    const rawName = (item.name || '').trim()
    const nameDigits = rawName.replace(/\D/g, '')
    const phoneDigits = phone.replace(/\D/g, '')
    const name = rawName && nameDigits !== phoneDigits ? rawName : phone
    cleaned.push({ phone, name, rawJid: item.jid })
  }
  return cleaned
}

function mergeCleanContacts(
  existing: CleanContactItem[],
  incoming: CleanContactItem[],
): CleanContactItem[] {
  return mergeByKey(
    existing as unknown as Record<string, unknown>[],
    incoming as unknown as Record<string, unknown>[],
    (c) => String(c.phone || ''),
  ) as unknown as CleanContactItem[]
}

function persistAvatarUrl(deviceId: string, phone: string, url: string) {
  if (!deviceId || !phone || !url) return
  const current = avatarMemoryCache.get(deviceId) ?? {}
  if (current[phone] === url) return

  const next = { ...current, [phone]: url }
  avatarMemoryCache.set(deviceId, next)

  const existingTimer = avatarWriteTimers.get(deviceId)
  if (existingTimer) clearTimeout(existingTimer)

  const timer = setTimeout(() => {
    InteractionManager.runAfterInteractions(() => {
      void writeBucket('profiles', deviceId, 'avatars', next)
    })
  }, 800)
  avatarWriteTimers.set(deviceId, timer)
}

const ContactAvatarRow = memo(function ContactAvatarRow({
  phone,
  rawJid,
  name,
  deviceId,
  cachedAvatars,
  onAvatarSaved,
}: {
  phone: string
  rawJid: string
  name: string
  deviceId: string
  cachedAvatars: Record<string, string>
  onAvatarSaved: (phone: string, url: string) => void
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const cachedUri = cachedAvatars[phone] || avatarMemoryCache.get(deviceId)?.[phone]

  const avatarQuery = useQuery({
    queryKey: ['contact-page-avatar', deviceId, phone, connectionId],
    queryFn: trackedQueryFn(connectionId, () =>
      getUserAvatar({ phone: rawJid || phone }, deviceId),
    ),
    enabled: connectionId !== null && Boolean(phone) && !cachedUri,
    retry: false,
    networkMode: 'offlineFirst',
    staleTime: 30 * 60_000,
    gcTime: 24 * 60 * 60_000,
    notifyOnChangeProps: ['data'],
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const avatarUrl = avatarQuery.data?.url || cachedUri

  useEffect(() => {
    if (!avatarQuery.data?.url) return
    persistAvatarUrl(deviceId, phone, avatarQuery.data.url)
    onAvatarSaved(phone, avatarQuery.data.url)
  }, [avatarQuery.data?.url, deviceId, onAvatarSaved, phone])

  const palette = avatarStyleFor(phone)
  const initial = (name || phone || '?').trim().slice(0, 1).toUpperCase()

  return (
    <View style={[styles.avatarCircle, { backgroundColor: palette.backgroundColor }]}>
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
      ) : (
        <Text style={[styles.avatarFallbackText, { color: palette.color }]}>{initial}</Text>
      )}
    </View>
  )
})

interface ContactPageProps {
  onBack?: () => void
  onSelectContact?: (jid: string) => void
  onNavigate?: (route: AppRoute) => void
}

export default function ContactPage({ onBack, onSelectContact, onNavigate }: ContactPageProps) {
  const device = useSelectedDevice()
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [storedContacts, setStoredContacts] = useState<CleanContactItem[]>(() =>
    device ? contactsMemoryCache.get(device) ?? [] : [],
  )
  const [avatarMap, setAvatarMap] = useState<Record<string, string>>(() =>
    device ? avatarMemoryCache.get(device) ?? {} : {},
  )

  const writeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSavedFpRef = useRef('')

  const { data, error } = usePrivateQuery({
    queryKey: ['contacts', device],
    queryFn: listContacts,
    enabled: !!device,
  })

  // 1. Hydrate contacts na profile pics (memory first, kisha AsyncStorage)
  useEffect(() => {
    if (!device) return
    let active = true

    const memContacts = contactsMemoryCache.get(device)
    if (memContacts?.length) {
      setStoredContacts(memContacts)
    }
    const memAvatars = avatarMemoryCache.get(device)
    if (memAvatars && Object.keys(memAvatars).length > 0) {
      setAvatarMap(memAvatars)
    }

    void Promise.all([
      readBucket<CleanContactItem[]>('profiles', device, 'contacts', []),
      readBucket<Record<string, string>>('profiles', device, 'avatars', {}),
    ]).then(([cachedContacts, cachedAvatars]) => {
      if (!active) return

      if (Array.isArray(cachedContacts) && cachedContacts.length > 0) {
        const cleanCached = toCleanContacts(cachedContacts as unknown as ContactInfo[])
        contactsMemoryCache.set(device, cleanCached)
        setStoredContacts((prev) =>
          prev.length > 0 ? mergeCleanContacts(cleanCached, prev) : cleanCached,
        )
      }

      if (cachedAvatars && typeof cachedAvatars === 'object') {
        const mergedAvatars = {
          ...cachedAvatars,
          ...(avatarMemoryCache.get(device) ?? {}),
        }
        avatarMemoryCache.set(device, mergedAvatars)
        setAvatarMap(mergedAvatars)
      }
    })

    return () => {
      active = false
      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
    }
  }, [device])

  // 2. Hifadhi contacts safi (jina + namba tu) nyuma ya interaction/debounce
  useEffect(() => {
    if (!device || !data?.data?.length) return
    const incoming = toCleanContacts(data.data)
    if (incoming.length === 0) return

    const fp = `${incoming.length}:${incoming[0]?.phone ?? ''}:${incoming[incoming.length - 1]?.phone ?? ''}`
    if (fp === lastSavedFpRef.current) return
    lastSavedFpRef.current = fp

    setStoredContacts((prev) => {
      const merged = mergeCleanContacts(prev, incoming)
      contactsMemoryCache.set(device, merged)

      if (writeTimerRef.current) clearTimeout(writeTimerRef.current)
      writeTimerRef.current = setTimeout(() => {
        InteractionManager.runAfterInteractions(() => {
          void writeBucket('profiles', device, 'contacts', merged)
        })
      }, 1000)

      return merged
    })
  }, [data?.data, device])

  const handleAvatarSaved = useCallback((phone: string, url: string) => {
    setAvatarMap((prev) => (prev[phone] === url ? prev : { ...prev, [phone]: url }))
  }, [])

  const contacts = useMemo(() => {
    const remote = toCleanContacts(data?.data ?? [])
    if (remote.length === 0) return storedContacts
    if (storedContacts.length === 0) return remote
    return mergeCleanContacts(storedContacts, remote)
  }, [data?.data, storedContacts])

  const sortedAndFiltered = useMemo(() => {
    const sorted = [...contacts].sort((a, b) => {
      const cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      if (cmp !== 0) return cmp
      return a.phone.localeCompare(b.phone)
    })

    const q = search.trim().toLowerCase()
    if (!q) return sorted

    return sorted.filter(
      (contact) =>
        contact.name.toLowerCase().includes(q) ||
        contact.phone.toLowerCase().includes(q),
    )
  }, [contacts, search])

  const handleBack = useCallback(() => {
    if (onBack) {
      onBack()
      return
    }
    onNavigate?.('chats')
  }, [onBack, onNavigate])

  const handleOpenChat = useCallback(
    (contact: CleanContactItem) => {
      if (onSelectContact) {
        onSelectContact(contact.rawJid || contact.phone)
        return
      }
      onNavigate?.('chats')
    },
    [onNavigate, onSelectContact],
  )

  const keyExtractor = useCallback((contact: CleanContactItem) => contact.phone, [])
  const renderSeparator = useCallback(() => <View style={styles.rowDivider} />, [])

  const renderItem = useCallback(
    ({ item: contact }: { item: CleanContactItem }) => (
      <TouchableOpacity
        style={styles.contactRow}
        onPress={() => handleOpenChat(contact)}
        activeOpacity={0.75}
      >
        <View style={styles.contactRowLeft}>
          <ContactAvatarRow
            phone={contact.phone}
            rawJid={contact.rawJid}
            name={contact.name}
            deviceId={device ?? ''}
            cachedAvatars={avatarMap}
            onAvatarSaved={handleAvatarSaved}
          />
          <View style={styles.contactMeta}>
            <Text style={styles.contactName} numberOfLines={1}>
              {contact.name}
            </Text>
            <Text style={styles.contactNumber} numberOfLines={1}>
              {contact.phone}
            </Text>
          </View>
        </View>
        <MessageSquare size={18} color="#25d366" strokeWidth={2} />
      </TouchableOpacity>
    ),
    [avatarMap, device, handleAvatarSaved, handleOpenChat],
  )

  if (!device) {
    return (
      <ScrollView style={styles.screenRoot} contentContainerStyle={styles.guardContent}>
        <DeviceGuard />
      </ScrollView>
    )
  }

  return (
    <View style={styles.screenRoot}>
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={handleBack}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <ArrowLeft size={18} color="#e9edef" strokeWidth={2} />
          </TouchableOpacity>
          <View style={styles.headerTitles}>
            <Text style={styles.pageTitle} numberOfLines={1}>
              Select contact
            </Text>
            <Text style={styles.pageSubtitle} numberOfLines={1}>
              {search.trim()
                ? `${sortedAndFiltered.length} of ${contacts.length} contacts`
                : `${contacts.length} contacts`}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            setSearchOpen((prev) => {
              if (prev) setSearch('')
              return !prev
            })
          }}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Toggle search"
        >
          {searchOpen ? (
            <X size={18} color="#e9edef" strokeWidth={2} />
          ) : (
            <Search size={18} color="#e9edef" strokeWidth={2} />
          )}
        </TouchableOpacity>
      </View>

      {searchOpen ? (
        <View style={styles.searchWrap}>
          <Search size={16} color="#8696a0" strokeWidth={2} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search name or number..."
            placeholderTextColor="#8696a0"
            autoFocus
            autoCorrect={false}
          />
          {search ? (
            <TouchableOpacity
              style={styles.clearSearchBtn}
              onPress={() => setSearch('')}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <X size={16} color="#8696a0" strokeWidth={2} />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.sectionLabel}>Contacts on WhatsApp</Text>

      {error && contacts.length === 0 ? (
        <View style={styles.stateBox}>
          <Text style={styles.errorText}>{toApiError(error).message}</Text>
        </View>
      ) : sortedAndFiltered.length === 0 ? (
        <View style={styles.stateBox}>
          <Text style={styles.emptyText}>
            {contacts.length === 0 ? 'No contacts synced.' : 'No matching contacts found.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={sortedAndFiltered}
          keyExtractor={keyExtractor}
          style={styles.listView}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={7}
          removeClippedSubviews
          ItemSeparatorComponent={renderSeparator}
          renderItem={renderItem}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 16,
    gap: 10,
  },
  guardContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    gap: 8,
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  pageTitle: {
    fontSize: FONT_PAGE_TITLE,
    fontWeight: '600',
    color: '#e9edef',
  },
  pageSubtitle: {
    fontSize: FONT_PAGE_SUBTITLE,
    color: '#8696a0',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 10,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: FONT_SEARCH_INPUT,
    color: '#e9edef',
    paddingVertical: 4,
  },
  clearSearchBtn: {
    padding: 4,
  },
  sectionLabel: {
    fontSize: FONT_SECTION_LABEL,
    fontWeight: '600',
    color: '#8696a0',
    paddingHorizontal: 4,
  },
  stateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
  },
  errorText: {
    fontSize: 14.5,
    color: '#f15c6d',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14.5,
    color: '#8696a0',
    textAlign: 'center',
  },
  listView: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  listContent: {
    paddingVertical: 4,
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#222e35',
    marginHorizontal: 12,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  contactRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallbackText: {
    fontSize: FONT_AVATAR_INITIAL,
    fontWeight: '700',
  },
  contactMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  contactName: {
    fontSize: FONT_CONTACT_NAME,
    fontWeight: '500',
    color: '#e9edef',
  },
  contactNumber: {
    fontSize: FONT_CONTACT_NUMBER,
    color: '#8696a0',
  },
})

import { useMemo, useState } from 'react'
import {
  FlatList,
  Image,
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
import { DpScaleView } from '../components/layout/dp-scale'
import { listContacts, getUserAvatar } from '../api/user'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { toApiError } from '../lib/api-error'
import { connectionPlaceholder, trackedQueryFn, usePrivateQuery } from '../lib/private-query'
import { useConnection } from '../stores/connection'

// Ukubwa wa maandishi (ongeza au punguza namba hizi upendavyo)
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

function avatarStyleFor(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  const item = AVATAR_PALETTE[hash % AVATAR_PALETTE.length]
  return { backgroundColor: item.bg, color: item.color }
}

function ContactAvatarRow({
  jid,
  name,
  deviceId,
}: {
  jid: string
  name: string
  deviceId: string
}) {
  const connectionId = useConnection((state) => state.connectionId)
  const avatarQuery = useQuery({
    queryKey: ['contact-page-avatar', deviceId, jid, connectionId],
    queryFn: trackedQueryFn(connectionId, () => getUserAvatar({ phone: jid }, deviceId)),
    enabled: connectionId !== null && Boolean(jid),
    retry: false,
    staleTime: 5 * 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getUserAvatar>>>(connectionId),
  })

  const palette = avatarStyleFor(jid)
  const avatarUrl = avatarQuery.data?.url
  const initial = (name || jid || '?').trim().slice(0, 1).toUpperCase()

  return (
    <View style={[styles.avatarCircle, { backgroundColor: palette.backgroundColor }]}>
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
      ) : (
        <Text style={[styles.avatarFallbackText, { color: palette.color }]}>{initial}</Text>
      )}
    </View>
  )
}

function normalizeSortKey(contact: { name?: string; jid: string }): string {
  const rawName = (contact.name || '').trim()
  if (rawName) return rawName
  return contact.jid.split('@')[0]?.split(':')[0] || contact.jid
}

function formatContactNumber(jid: string): string {
  const userPart = jid.split('@')[0]?.split(':')[0] || ''
  if (!userPart) return jid
  return userPart.startsWith('+') ? userPart : `+${userPart}`
}

interface ContactPageProps {
  onBack?: () => void
  onSelectContact?: (jid: string) => void
  onNavigate?: (route: AppRoute) => void
}

export default function ContactPage({ onBack, onSelectContact, onNavigate }: ContactPageProps) {
  const device = useSelectedDevice()
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')

  const { data, isLoading, error } = usePrivateQuery({
    queryKey: ['contacts', device],
    queryFn: listContacts,
    enabled: !!device,
  })

  const contacts = data?.data ?? []

  const sortedAndFiltered = useMemo(() => {
    const sorted = [...contacts].sort((a, b) => {
      const keyA = normalizeSortKey(a)
      const keyB = normalizeSortKey(b)
      const cmp = keyA.localeCompare(keyB, undefined, { sensitivity: 'base' })
      if (cmp !== 0) return cmp
      return a.jid.localeCompare(b.jid)
    })

    const q = search.trim().toLowerCase()
    if (!q) return sorted

    return sorted.filter((contact) => {
      const name = (contact.name || '').toLowerCase()
      const numberLabel = formatContactNumber(contact.jid).toLowerCase()
      return (
        name.includes(q) ||
        numberLabel.includes(q) ||
        contact.jid.toLowerCase().includes(q)
      )
    })
  }, [contacts, search])

  const handleBack = () => {
    if (onBack) {
      onBack()
      return
    }
    onNavigate?.('chats')
  }

  const handleOpenChat = (jid: string) => {
    if (onSelectContact) {
      onSelectContact(jid)
      return
    }
    onNavigate?.('chats')
  }

  if (!device) {
    return (
      <View style={styles.screenRoot}>
        <DpScaleView style={styles.scaleFrame}>
          <ScrollView style={styles.innerFlex} contentContainerStyle={styles.guardContent}>
            <DeviceGuard />
          </ScrollView>
        </DpScaleView>
      </View>
    )
  }

  return (
    <View style={styles.screenRoot}>
      <DpScaleView style={styles.scaleFrame}>
        <View style={styles.pageBody}>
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

          {isLoading ? (
            <View style={styles.skeletonList}>
              <View style={styles.skeletonRow} />
              <View style={styles.skeletonRow} />
              <View style={styles.skeletonRow} />
            </View>
          ) : error ? (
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
              keyExtractor={(contact) => contact.jid}
              style={styles.listView}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              ItemSeparatorComponent={() => <View style={styles.rowDivider} />}
              renderItem={({ item: contact }) => {
                const title = contact.name?.trim() || formatContactNumber(contact.jid)
                const subtitle = formatContactNumber(contact.jid)

                return (
                  <TouchableOpacity
                    style={styles.contactRow}
                    onPress={() => handleOpenChat(contact.jid)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.contactRowLeft}>
                      <ContactAvatarRow jid={contact.jid} name={title} deviceId={device} />
                      <View style={styles.contactMeta}>
                        <Text style={styles.contactName} numberOfLines={1}>
                          {title}
                        </Text>
                        <Text style={styles.contactNumber} numberOfLines={1}>
                          {subtitle}
                        </Text>
                      </View>
                    </View>
                    <MessageSquare size={18} color="#25d366" strokeWidth={2} />
                  </TouchableOpacity>
                )
              }}
            />
          )}
        </View>
      </DpScaleView>
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    overflow: 'hidden',
  },
  scaleFrame: {
    flex: 1,
  },
  innerFlex: {
    flex: 1,
  },
  pageBody: {
    flex: 1,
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
  skeletonList: {
    gap: 8,
  },
  skeletonRow: {
    height: 58,
    borderRadius: 12,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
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

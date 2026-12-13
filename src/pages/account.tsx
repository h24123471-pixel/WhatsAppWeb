import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Smartphone,
  Store,
  User,
  UserCheck,
} from 'lucide-react-native'
import type { AppRoute } from '../app'
import { DpScaleView } from '../components/shared/dp-scale'
import { AvatarForm } from '../features/account/avatar-form'
import { BusinessProfileForm } from '../features/account/business-profile-form'
import { ChangeAvatarForm } from '../features/account/change-avatar-form'
import { PrivacyView } from '../features/account/privacy-view'
import { MyProfileCard } from '../features/account/profile-card'
import { PushnameForm } from '../features/account/pushname-form'
import { UserCheckForm } from '../features/account/user-check-form'
import { UserInfoForm } from '../features/account/user-info-form'
import { RecipientBar } from '../features/messaging/recipient-bar'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDevices } from '../hooks/use-devices'
import { useConnection } from '../stores/connection'

// ============================================================================
// UKUBWA WA MAANDISHI (FONT SIZE SCALE) — Badilisha namba hizi unavyotaka
// ============================================================================
const IDENTITY_NAME_TEXT = 21.5
const IDENTITY_SUBTITLE_TEXT = 13.5
const SECTION_TITLE_TEXT = 17
const SECTION_DESC_TEXT = 13.5
const MENU_TITLE_TEXT = 15.5
const MENU_SUB_TEXT = 13
const TAB_TEXT = 14

type LookupKind = 'info' | 'check' | 'avatar' | 'business'

interface LookupType {
  value: LookupKind
  label: string
  description: string
  form: ReactNode
}

const lookups: LookupType[] = [
  {
    value: 'info',
    label: 'User info',
    description: "Look up a user's public info by phone or LID.",
    form: <UserInfoForm />,
  },
  {
    value: 'check',
    label: 'User check',
    description: 'Check whether a number is on WhatsApp.',
    form: <UserCheckForm />,
  },
  {
    value: 'avatar',
    label: 'Avatar',
    description: 'Fetch a profile picture by phone or group.',
    form: <AvatarForm />,
  },
  {
    value: 'business',
    label: 'Business profile',
    description: "Fetch a WhatsApp Business account's public profile.",
    form: <BusinessProfileForm />,
  },
]

function LookupIcon({
  value,
  size = 15,
  color,
}: {
  value: LookupKind
  size?: number
  color: string
}) {
  switch (value) {
    case 'info':
      return <Search size={size} color={color} strokeWidth={2} />
    case 'check':
      return <UserCheck size={size} color={color} strokeWidth={2} />
    case 'avatar':
      return <ImageIcon size={size} color={color} strokeWidth={2} />
    case 'business':
      return <Store size={size} color={color} strokeWidth={2} />
  }
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <View style={styles.sectionCard}>
      <View style={styles.sectionCardHeader}>
        <Text style={styles.sectionCardTitle}>{title}</Text>
        {description ? <Text style={styles.sectionCardDesc}>{description}</Text> : null}
      </View>
      <View style={styles.sectionCardBody}>{children}</View>
    </View>
  )
}

function AccountCenterAvatar({
  device,
}: {
  device?: { id: string; display_name?: string; jid?: string }
}) {
  const avatar = useDeviceAvatar(device as never)
  const initial = (device?.display_name || device?.jid || 'A').trim().slice(0, 1).toUpperCase()

  return (
    <View style={styles.centerAvatarRing}>
      <View style={styles.centerAvatarInner}>
        {avatar.data?.url ? (
          <Image
            source={{ uri: avatar.data.url }}
            style={styles.centerAvatarImage}
            resizeMode="cover"
          />
        ) : (
          <Text style={styles.centerAvatarFallback}>{initial}</Text>
        )}
      </View>
    </View>
  )
}

function LookupPanel() {
  const [type, setType] = useState<LookupKind>('info')
  const [pickerOpen, setPickerOpen] = useState(false)
  const active = lookups.find((item) => item.value === type) ?? lookups[0]

  return (
    <View style={styles.lookupStack}>
      <View style={styles.lookupChipsRow}>
        {lookups.map((item) => {
          const selected = type === item.value
          const iconColor = selected ? '#0b141a' : '#8696a0'
          return (
            <TouchableOpacity
              key={item.value}
              style={[styles.lookupChip, selected && styles.lookupChipActive]}
              onPress={() => setType(item.value)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityState={{ selected }}
            >
              <LookupIcon value={item.value} size={14} color={iconColor} />
              <Text
                style={[styles.lookupChipText, selected && styles.lookupChipTextActive]}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <View style={styles.mobilePickerGroup}>
        <Text style={styles.pickerLabel}>Lookup type</Text>
        <TouchableOpacity
          style={styles.pickerTrigger}
          onPress={() => setPickerOpen(true)}
          activeOpacity={0.75}
        >
          <View style={styles.pickerTriggerLeft}>
            <LookupIcon value={active.value} size={16} color="#25d366" />
            <Text style={styles.pickerTriggerText}>{active.label}</Text>
          </View>
          <ChevronDown size={16} color="#8696a0" strokeWidth={2} />
        </TouchableOpacity>

        <Modal
          visible={pickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setPickerOpen(false)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setPickerOpen(false)}>
            <Pressable style={styles.modalSheet} onPress={() => {}}>
              <Text style={styles.modalTitle}>Select lookup type</Text>
              {lookups.map((item) => {
                const selected = item.value === type
                return (
                  <TouchableOpacity
                    key={item.value}
                    style={[styles.modalOption, selected && styles.modalOptionActive]}
                    onPress={() => {
                      setType(item.value)
                      setPickerOpen(false)
                    }}
                    activeOpacity={0.75}
                  >
                    <View style={styles.modalOptionLeft}>
                      <LookupIcon
                        value={item.value}
                        size={16}
                        color={selected ? '#25d366' : '#8696a0'}
                      />
                      <Text
                        style={[
                          styles.modalOptionText,
                          selected && styles.modalOptionTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </View>
                    {selected ? <Check size={16} color="#25d366" strokeWidth={2.4} /> : null}
                  </TouchableOpacity>
                )
              })}
            </Pressable>
          </Pressable>
        </Modal>
      </View>

      <SectionCard title={active.label} description={active.description}>
        {active.form}
      </SectionCard>
    </View>
  )
}

interface AccountPageProps {
  onBack?: () => void
  onOpenDevices?: () => void
  onOpenSettings?: () => void
  onLogout?: () => void
  onNavigate?: (route: AppRoute) => void
}

export default function AccountPage({
  onBack,
  onOpenDevices,
  onOpenSettings,
  onLogout,
  onNavigate,
}: AccountPageProps) {
  const queryClient = useQueryClient()
  const selectedDeviceId = useSelectedDevice()
  const { data: devices, isFetching: devicesFetching } = useDevices()

  const connectionId = useConnection((state) => state.connectionId)
  const disconnect = useConnection((state) => state.disconnect)

  const [tab, setTab] = useState<'account' | 'lookup'>('account')
  const [synced, setSynced] = useState(false)
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current)
      }
    }
  }, [])

  const activeDevice = useMemo(
    () => devices?.find((item) => item.id === selectedDeviceId) ?? devices?.[0],
    [devices, selectedDeviceId],
  )

  const handleBack = () => {
    if (onBack) {
      onBack()
      return
    }
    onNavigate?.('settings')
  }

  const handleOpenDevices = () => {
    if (onOpenDevices) {
      onOpenDevices()
      return
    }
    onNavigate?.('qr')
  }

  const handleOpenSettings = () => {
    if (onOpenSettings) {
      onOpenSettings()
      return
    }
    onNavigate?.('settings')
  }

  const handleSyncAccount = () => {
    void queryClient.invalidateQueries({ queryKey: ['devices'] })
    setSynced(true)
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current)
    }
    syncTimerRef.current = setTimeout(() => setSynced(false), 1800)
  }

  const handleLogout = () => {
    queryClient.clear()
    disconnect()
    if (onLogout) {
      onLogout()
      return
    }
    onNavigate?.('loader')
  }

  if (!selectedDeviceId) {
    return (
      <View style={styles.screenRoot}>
        <DpScaleView style={styles.scaleContainer}>
          <ScrollView
            style={styles.innerScroll}
            contentContainerStyle={styles.guardScrollContent}
          >
            <DeviceGuard />
          </ScrollView>
        </DpScaleView>
      </View>
    )
  }

  const displayName = activeDevice?.display_name || selectedDeviceId || 'Connected Account'
  const subtitle = activeDevice?.jid || activeDevice?.id || 'No active session'
  const isOnline = Boolean(connectionId || activeDevice)

  return (
    <View style={styles.screenRoot}>
      <DpScaleView style={styles.scaleContainer}>
        <ScrollView
          style={styles.innerScroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.iconCircleBtn}
              onPress={handleBack}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <ArrowLeft size={19} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncBtn}
              onPress={handleSyncAccount}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Refresh account"
            >
              {synced ? (
                <>
                  <Check size={15} color="#25d366" strokeWidth={2.4} />
                  <Text style={styles.syncedText}>Synced</Text>
                </>
              ) : devicesFetching ? (
                <>
                  <ActivityIndicator size="small" color="#25d366" />
                  <Text style={styles.syncText}>Sync</Text>
                </>
              ) : (
                <>
                  <RefreshCw size={14} color="#8696a0" strokeWidth={2} />
                  <Text style={styles.syncText}>Sync</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Centered Profile Identity */}
          <View style={styles.identitySection}>
            <AccountCenterAvatar device={activeDevice} />
            <Text style={styles.identityName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.identitySubtitle} numberOfLines={1}>
              {subtitle}
            </Text>

            <View style={styles.statusPill}>
              <View
                style={[
                  styles.statusDot,
                  isOnline ? styles.statusDotOnline : styles.statusDotStandby,
                ]}
              />
              <Text
                style={[
                  styles.statusLabel,
                  isOnline ? styles.statusLabelOnline : styles.statusLabelStandby,
                ]}
              >
                {isOnline ? 'Active Session' : 'Standby'}
              </Text>
            </View>
          </View>

          {/* Main Tabs: My Account & Lookup */}
          <View style={styles.tabBar}>
            <TouchableOpacity
              style={[styles.tabBtn, tab === 'account' && styles.tabBtnActive]}
              onPress={() => setTab('account')}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === 'account' }}
            >
              <User
                size={15}
                color={tab === 'account' ? '#0b141a' : '#8696a0'}
                strokeWidth={2.2}
              />
              <Text style={[styles.tabText, tab === 'account' && styles.tabTextActive]}>
                My account
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tabBtn, tab === 'lookup' && styles.tabBtnActive]}
              onPress={() => setTab('lookup')}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === 'lookup' }}
            >
              <Search
                size={15}
                color={tab === 'lookup' ? '#0b141a' : '#8696a0'}
                strokeWidth={2.2}
              />
              <Text style={[styles.tabText, tab === 'lookup' && styles.tabTextActive]}>
                Lookup
              </Text>
            </TouchableOpacity>
          </View>

          {tab === 'account' ? (
            <View style={styles.tabStack}>
              <MyProfileCard />

              <SectionCard title="Change avatar" description="Update your own profile picture.">
                <ChangeAvatarForm />
              </SectionCard>

              <SectionCard title="Change push name" description="Update your WhatsApp display name.">
                <PushnameForm />
              </SectionCard>

              <SectionCard title="My privacy" description="Your current privacy settings.">
                <PrivacyView />
              </SectionCard>

              <View style={styles.menuGroupCard}>
                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={handleOpenDevices}
                  activeOpacity={0.75}
                >
                  <View style={styles.menuRowLeft}>
                    <Smartphone size={18} color="#25d366" strokeWidth={2} />
                    <View style={styles.menuTextCol}>
                      <Text style={styles.menuTitle}>Linked devices</Text>
                      <Text style={styles.menuSub} numberOfLines={1}>
                        {devices?.length
                          ? `${devices.length} device${devices.length > 1 ? 's' : ''} registered`
                          : 'Switch or manage connected devices'}
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={18} color="#8696a0" strokeWidth={2} />
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={handleOpenSettings}
                  activeOpacity={0.75}
                >
                  <View style={styles.menuRowLeft}>
                    <Settings size={18} color="#8696a0" strokeWidth={2} />
                    <View style={styles.menuTextCol}>
                      <Text style={styles.menuTitle}>App & server settings</Text>
                      <Text style={styles.menuSub} numberOfLines={1}>
                        Server URL, appearance, cache & metrics
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={18} color="#8696a0" strokeWidth={2} />
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.menuRow}
                  onPress={handleLogout}
                  activeOpacity={0.75}
                >
                  <View style={styles.menuRowLeft}>
                    <LogOut size={18} color="#f15c6d" strokeWidth={2} />
                    <Text style={styles.dangerTitle}>Disconnect & logout</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.tabStack}>
              <RecipientBar showStatus={false} />
              <LookupPanel />
            </View>
          )}
        </ScrollView>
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
  scaleContainer: {
    flex: 1,
  },
  innerScroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 32,
    gap: 14,
  },
  guardScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    paddingHorizontal: 12,
  },
  syncText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8696a0',
  },
  syncedText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#25d366',
  },
  identitySection: {
    alignItems: 'center',
    paddingVertical: 6,
    gap: 6,
  },
  centerAvatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2.5,
    borderColor: '#25d366',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111b21',
  },
  centerAvatarInner: {
    width: '100%',
    height: '100%',
    borderRadius: 44,
    overflow: 'hidden',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerAvatarImage: {
    width: '100%',
    height: '100%',
  },
  centerAvatarFallback: {
    fontSize: 32,
    fontWeight: '700',
    color: '#e9edef',
  },
  identityName: {
    marginTop: 4,
    fontSize: IDENTITY_NAME_TEXT,
    fontWeight: '700',
    color: '#e9edef',
  },
  identitySubtitle: {
    fontSize: IDENTITY_SUBTITLE_TEXT,
    color: '#8696a0',
  },
  statusPill: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotOnline: {
    backgroundColor: '#25d366',
  },
  statusDotStandby: {
    backgroundColor: '#fbbf24',
  },
  statusLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  statusLabelOnline: {
    color: '#25d366',
  },
  statusLabelStandby: {
    color: '#fbbf24',
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: '#25d366',
  },
  tabText: {
    fontSize: TAB_TEXT,
    fontWeight: '600',
    color: '#8696a0',
  },
  tabTextActive: {
    color: '#0b141a',
  },
  tabStack: {
    gap: 14,
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 14,
    gap: 12,
  },
  sectionCardHeader: {
    gap: 3,
  },
  sectionCardTitle: {
    fontSize: SECTION_TITLE_TEXT,
    fontWeight: '600',
    color: '#e9edef',
  },
  sectionCardDesc: {
    fontSize: SECTION_DESC_TEXT,
    color: '#8696a0',
  },
  sectionCardBody: {
    gap: 8,
  },
  menuGroupCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 10,
  },
  menuRowLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  menuTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  menuTitle: {
    fontSize: MENU_TITLE_TEXT,
    fontWeight: '500',
    color: '#e9edef',
  },
  menuSub: {
    fontSize: MENU_SUB_TEXT,
    color: '#8696a0',
  },
  dangerTitle: {
    fontSize: MENU_TITLE_TEXT,
    fontWeight: '600',
    color: '#f15c6d',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#222e35',
  },
  lookupStack: {
    gap: 12,
  },
  lookupChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 8,
  },
  lookupChip: {
    flexGrow: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  lookupChipActive: {
    backgroundColor: '#25d366',
  },
  lookupChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8696a0',
  },
  lookupChipTextActive: {
    color: '#0b141a',
    fontWeight: '600',
  },
  mobilePickerGroup: {
    gap: 6,
  },
  pickerLabel: {
    fontSize: 12.5,
    color: '#8696a0',
  },
  pickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pickerTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerTriggerText: {
    fontSize: 14.5,
    color: '#e9edef',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.75)',
    justifyContent: 'center',
    padding: 16,
  },
  modalSheet: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 340,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 6,
  },
  modalTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#25d366',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  modalOptionActive: {
    backgroundColor: '#202c33',
  },
  modalOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalOptionText: {
    fontSize: 14.5,
    color: '#e9edef',
  },
  modalOptionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
})

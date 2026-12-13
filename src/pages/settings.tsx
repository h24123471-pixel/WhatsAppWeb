import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  ArrowLeft,
  Check,
  ChevronDown,
  HardDrive,
  LogOut,
  MessageSquare,
  Palette,
  RefreshCw,
  Server,
  Smartphone,
  User,
} from 'lucide-react-native'
import type { AppRoute } from '../app'
import { DpScaleView } from '../components/layout/dp-scale'
import { MetricsCard } from '../features/server/metrics-card'
import { useAppInfo } from '../hooks/use-app-info'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useSelectedDevice } from '../hooks/use-device-guard'
import { useDevices } from '../hooks/use-devices'
import { formatBytes } from '../lib/format'
import { useConnection } from '../stores/connection'

// ============================================================================
// UKUBWA WA MAANDISHI (FONT SIZE SCALE) — Badilisha namba hizi unavyotaka
// ============================================================================
const PROFILE_NAME_TEXT = 26
const PROFILE_SUBTITLE_TEXT = 15
const ITEM_TITLE_TEXT = 18.5
const ITEM_DESC_TEXT = 14.5
const DETAIL_LABEL_TEXT = 15
const DETAIL_VALUE_TEXT = 15

type SettingsSection = 'overview' | 'connection' | 'metrics' | 'appearance' | 'chats' | 'storage'
type ThemeMode = 'light' | 'dark' | 'system'

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

function SettingsCenterAvatar({
  device,
}: {
  device?: { id: string; display_name?: string; jid?: string }
}) {
  const avatar = useDeviceAvatar(device as never)
  const initial = (device?.display_name || device?.jid || 'P').trim().slice(0, 1).toUpperCase()

  return (
    <View style={styles.centerAvatar}>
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
  )
}

interface SettingsPageProps {
  onBack?: () => void
  onOpenAccount?: () => void
  onOpenDevices?: () => void
  onLogout?: () => void
  onNavigate?: (route: AppRoute) => void
}

export default function SettingsPage({
  onBack,
  onOpenAccount,
  onOpenDevices,
  onLogout,
  onNavigate,
}: SettingsPageProps) {
  const queryClient = useQueryClient()
  const selectedDeviceId = useSelectedDevice()
  const { data: devices } = useDevices()
  const { data: info, isLoading: infoLoading, error: infoError } = useAppInfo()

  const baseUrl = useConnection((state) => state.baseUrl)
  const username = useConnection((state) => state.username)
  const connect = useConnection((state) => state.connect)
  const disconnect = useConnection((state) => state.disconnect)

  const activeDevice = useMemo(
    () => devices?.find((item) => item.id === selectedDeviceId) ?? devices?.[0],
    [devices, selectedDeviceId],
  )

  const [section, setSection] = useState<SettingsSection>('overview')
  const [serverDraft, setServerDraft] = useState(baseUrl ?? '')
  const [serverSaved, setServerSaved] = useState(false)
  const [cacheCleared, setCacheCleared] = useState(false)
  const [theme, setTheme] = useState<ThemeMode>('dark')
  const [themeModalOpen, setThemeModalOpen] = useState(false)
  const [mediaPreview, setMediaPreview] = useState<boolean>(true)
  const [compactTime, setCompactTime] = useState<boolean>(false)

  const serverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cacheTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    setServerDraft(baseUrl ?? '')
  }, [baseUrl])

  useEffect(() => {
    return () => {
      if (serverTimerRef.current) clearTimeout(serverTimerRef.current)
      if (cacheTimerRef.current) clearTimeout(cacheTimerRef.current)
    }
  }, [])

  const handleBack = () => {
    if (section !== 'overview') {
      setSection('overview')
      return
    }
    if (onBack) {
      onBack()
      return
    }
    onNavigate?.('chats')
  }

  const handleOpenAccount = () => {
    if (onOpenAccount) {
      onOpenAccount()
      return
    }
    onNavigate?.('account')
  }

  const handleOpenDevices = () => {
    if (onOpenDevices) {
      onOpenDevices()
      return
    }
    onNavigate?.('qr')
  }

  const handleSaveServer = () => {
    const trimmed = serverDraft.trim()
    if (!trimmed) {
      disconnect()
      return
    }
    void connect(trimmed)
    setServerSaved(true)
    if (serverTimerRef.current) clearTimeout(serverTimerRef.current)
    serverTimerRef.current = setTimeout(() => setServerSaved(false), 2000)
  }

  const handleClearCache = () => {
    queryClient.clear()
    setCacheCleared(true)
    if (cacheTimerRef.current) clearTimeout(cacheTimerRef.current)
    cacheTimerRef.current = setTimeout(() => setCacheCleared(false), 2000)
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

  const sectionTitle: Record<SettingsSection, string> = {
    overview: '',
    connection: 'Connection & server',
    metrics: 'Server health',
    appearance: 'Appearance',
    chats: 'Chats & media',
    storage: 'Storage & cache',
  }

  const displayName = activeDevice?.display_name || selectedDeviceId || 'Connected Account'
  const deviceSubtitle = activeDevice?.jid || activeDevice?.id || selectedDeviceId || ''

  return (
    <View style={styles.screenRoot}>
      <DpScaleView style={styles.scaleFrame}>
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

            {section !== 'overview' ? (
              <Text style={styles.topBarTitle} numberOfLines={1}>
                {sectionTitle[section]}
              </Text>
            ) : null}
          </View>

          {/* OVERVIEW: Centered Profile + Plain List */}
          {section === 'overview' ? (
            <View style={styles.overviewStack}>
              <View style={styles.profileSection}>
                <SettingsCenterAvatar device={activeDevice} />
                <Text style={styles.profileName} numberOfLines={1}>
                  {displayName}
                </Text>
                {deviceSubtitle ? (
                  <Text style={styles.profileSubtitle} numberOfLines={1}>
                    {deviceSubtitle}
                  </Text>
                ) : null}
              </View>

              <View style={styles.listCard}>
                <TouchableOpacity
                  style={styles.listItem}
                  onPress={handleOpenAccount}
                  activeOpacity={0.75}
                >
                  <User size={19} color="#8696a0" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemTitle}>Account</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      Profile photo, display name, privacy & lookup
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.listItem}
                  onPress={handleOpenDevices}
                  activeOpacity={0.75}
                >
                  <Smartphone size={19} color="#8696a0" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemTitle}>Linked devices</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      {devices?.length
                        ? `${devices.length} device${devices.length > 1 ? 's' : ''} connected`
                        : 'Switch or manage connected devices'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.listItem}
                  onPress={() => setSection('connection')}
                  activeOpacity={0.75}
                >
                  <Server size={19} color="#8696a0" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemTitle}>Connection & server</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      {baseUrl || 'Server URL, auth username & /app/info'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.listItem}
                  onPress={() => setSection('metrics')}
                  activeOpacity={0.75}
                >
                  <Activity size={19} color="#8696a0" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemTitle}>Server health</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      Runtime metrics & system status
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.listItem}
                  onPress={() => setSection('appearance')}
                  activeOpacity={0.75}
                >
                  <Palette size={19} color="#8696a0" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemTitle}>Appearance</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      App theme ({theme})
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.listItem}
                  onPress={() => setSection('chats')}
                  activeOpacity={0.75}
                >
                  <MessageSquare size={19} color="#8696a0" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemTitle}>Chats & media</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      Media preview & compact timestamps
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.listItem}
                  onPress={() => setSection('storage')}
                  activeOpacity={0.75}
                >
                  <HardDrive size={19} color="#8696a0" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={styles.itemTitle}>Storage & cache</Text>
                    <Text style={styles.itemDesc} numberOfLines={1}>
                      Clear cached data & refresh queries
                    </Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.rowDivider} />

                <TouchableOpacity
                  style={styles.listItem}
                  onPress={handleLogout}
                  activeOpacity={0.75}
                >
                  <LogOut size={19} color="#f15c6d" strokeWidth={2} />
                  <View style={styles.itemTextCol}>
                    <Text style={[styles.itemTitle, styles.dangerText]}>Disconnect & logout</Text>
                    <Text style={[styles.itemDesc, styles.dangerSubText]} numberOfLines={1}>
                      End current dashboard session
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {/* SUB-VIEW 1: CONNECTION & SERVER */}
          {section === 'connection' ? (
            <View style={styles.sectionCard}>
              <Text style={styles.detailLabel}>Backend Base URL</Text>
              <View style={styles.urlRow}>
                <TextInput
                  style={styles.urlInput}
                  value={serverDraft}
                  onChangeText={setServerDraft}
                  placeholder="https://your-backend-url.up.railway.app"
                  placeholderTextColor="#8696a0"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveServer}
                  activeOpacity={0.8}
                >
                  {serverSaved ? (
                    <View style={styles.btnInnerRow}>
                      <Check size={16} color="#0b141a" strokeWidth={2.5} />
                      <Text style={styles.saveBtnText}>Saved</Text>
                    </View>
                  ) : (
                    <Text style={styles.saveBtnText}>Save</Text>
                  )}
                </TouchableOpacity>
              </View>

              <View style={styles.infoSection}>
                <View style={styles.infoRow}>
                  <Text style={styles.detailLabel}>Username</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {username || '— (no basic auth)'}
                  </Text>
                </View>

                {infoLoading ? <View style={styles.skeletonBlock} /> : null}

                {infoError ? (
                  <Text style={styles.itemDesc}>
                    This server does not expose /app/info yet (needs the cross-origin enablers
                    update).
                  </Text>
                ) : null}

                {info ? (
                  <>
                    <View style={styles.infoRow}>
                      <Text style={styles.detailLabel}>Version</Text>
                      <Text style={styles.detailValue}>{info.version}</Text>
                    </View>
                    <View style={styles.infoRow}>
                      <Text style={styles.detailLabel}>Device OS name</Text>
                      <Text style={styles.detailValue}>{info.os}</Text>
                    </View>
                    <View style={styles.infoRow}>
                      <Text style={styles.detailLabel}>Max image / file / video</Text>
                      <Text style={styles.detailValueRight}>
                        {formatBytes(info.max_image_size)} / {formatBytes(info.max_file_size)} /{' '}
                        {formatBytes(info.max_video_size)}
                      </Text>
                    </View>
                  </>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* SUB-VIEW 2: SERVER HEALTH METRICS */}
          {section === 'metrics' ? (
            <View style={styles.metricsWrap}>
              <MetricsCard />
            </View>
          ) : null}

          {/* SUB-VIEW 3: APPEARANCE */}
          {section === 'appearance' ? (
            <View style={styles.sectionCard}>
              <View style={styles.settingRowBetween}>
                <View style={styles.itemTextCol}>
                  <Text style={styles.itemTitle}>Theme</Text>
                  <Text style={styles.itemDesc}>Choose interface color theme</Text>
                </View>

                <TouchableOpacity
                  style={styles.themeBtn}
                  onPress={() => setThemeModalOpen(true)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.themeBtnText}>
                    {THEME_OPTIONS.find((item) => item.value === theme)?.label ?? 'Dark'}
                  </Text>
                  <ChevronDown size={15} color="#8696a0" strokeWidth={2} />
                </TouchableOpacity>
              </View>

              <Modal
                visible={themeModalOpen}
                transparent
                animationType="fade"
                onRequestClose={() => setThemeModalOpen(false)}
              >
                <Pressable style={styles.modalBackdrop} onPress={() => setThemeModalOpen(false)}>
                  <Pressable style={styles.modalCard} onPress={() => {}}>
                    <Text style={styles.modalTitle}>Theme</Text>
                    {THEME_OPTIONS.map((option) => {
                      const selected = option.value === theme
                      return (
                        <TouchableOpacity
                          key={option.value}
                          style={[styles.modalOption, selected && styles.modalOptionActive]}
                          onPress={() => {
                            setTheme(option.value)
                            setThemeModalOpen(false)
                          }}
                          activeOpacity={0.75}
                        >
                          <Text
                            style={[styles.modalOptionText, selected && styles.modalOptionTextActive]}
                          >
                            {option.label}
                          </Text>
                          {selected ? <Check size={16} color="#25d366" strokeWidth={2.4} /> : null}
                        </TouchableOpacity>
                      )
                    })}
                  </Pressable>
                </Pressable>
              </Modal>
            </View>
          ) : null}

          {/* SUB-VIEW 4: CHATS & MEDIA */}
          {section === 'chats' ? (
            <View style={styles.listCard}>
              <View style={styles.settingRowBetween}>
                <View style={styles.itemTextCol}>
                  <Text style={styles.itemTitle}>Media preview</Text>
                  <Text style={styles.itemDesc}>
                    Automatically load media thumbnails in chats & status
                  </Text>
                </View>
                <Switch
                  value={mediaPreview}
                  onValueChange={setMediaPreview}
                  trackColor={{ false: '#2a3942', true: 'rgba(37, 211, 102, 0.45)' }}
                  thumbColor={mediaPreview ? '#25d366' : '#8696a0'}
                />
              </View>

              <View style={styles.rowDivider} />

              <View style={styles.settingRowBetween}>
                <View style={styles.itemTextCol}>
                  <Text style={styles.itemTitle}>Compact timestamps</Text>
                  <Text style={styles.itemDesc}>
                    Show concise time labels in chat & update lists
                  </Text>
                </View>
                <Switch
                  value={compactTime}
                  onValueChange={setCompactTime}
                  trackColor={{ false: '#2a3942', true: 'rgba(37, 211, 102, 0.45)' }}
                  thumbColor={compactTime ? '#25d366' : '#8696a0'}
                />
              </View>
            </View>
          ) : null}

          {/* SUB-VIEW 5: STORAGE & CACHE */}
          {section === 'storage' ? (
            <View style={styles.sectionCard}>
              <View style={styles.settingRowBetween}>
                <View style={styles.itemTextCol}>
                  <Text style={styles.itemTitle}>Query cache</Text>
                  <Text style={styles.itemDesc}>
                    Clear cached queries and refresh live data
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.clearCacheBtn}
                  onPress={handleClearCache}
                  activeOpacity={0.75}
                >
                  {cacheCleared ? (
                    <View style={styles.btnInnerRow}>
                      <Check size={15} color="#25d366" strokeWidth={2.4} />
                      <Text style={[styles.clearCacheText, styles.clearCacheTextActive]}>
                        Cleared
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.btnInnerRow}>
                      <RefreshCw size={14.5} color="#e9edef" strokeWidth={2} />
                      <Text style={styles.clearCacheText}>Clear cache</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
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
  scaleFrame: {
    flex: 1,
  },
  innerScroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 14,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  topBarTitle: {
    flex: 1,
    fontSize: ITEM_TITLE_TEXT,
    fontWeight: '600',
    color: '#e9edef',
  },
  overviewStack: {
    gap: 18,
  },
  profileSection: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 4,
    gap: 4,
  },
  centerAvatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#202c33',
    borderWidth: 2,
    borderColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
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
  profileName: {
    marginTop: 8,
    fontSize: PROFILE_NAME_TEXT,
    fontWeight: '600',
    color: '#e9edef',
  },
  profileSubtitle: {
    fontSize: PROFILE_SUBTITLE_TEXT,
    color: '#8696a0',
  },
  listCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  itemTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  itemTitle: {
    fontSize: ITEM_TITLE_TEXT,
    fontWeight: '500',
    color: '#e9edef',
  },
  itemDesc: {
    fontSize: ITEM_DESC_TEXT,
    color: '#8696a0',
  },
  dangerText: {
    color: '#f15c6d',
  },
  dangerSubText: {
    color: 'rgba(241, 92, 109, 0.8)',
  },
  rowDivider: {
    height: 1,
    backgroundColor: '#222e35',
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 14,
  },
  detailLabel: {
    fontSize: DETAIL_LABEL_TEXT,
    color: '#8696a0',
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: DETAIL_VALUE_TEXT,
    color: '#e9edef',
  },
  detailValueRight: {
    maxWidth: '62%',
    textAlign: 'right',
    fontSize: DETAIL_VALUE_TEXT,
    color: '#e9edef',
  },
  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  urlInput: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#0b141a',
    paddingHorizontal: 12,
    fontSize: DETAIL_VALUE_TEXT,
    color: '#e9edef',
  },
  saveBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0b141a',
  },
  infoSection: {
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    paddingTop: 14,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  skeletonBlock: {
    height: 52,
    borderRadius: 10,
    backgroundColor: '#202c33',
  },
  metricsWrap: {
    gap: 12,
  },
  settingRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  themeBtnText: {
    fontSize: DETAIL_VALUE_TEXT,
    color: '#e9edef',
    fontWeight: '500',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.78)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 6,
  },
  modalTitle: {
    fontSize: 16,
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
  modalOptionText: {
    fontSize: 15,
    color: '#e9edef',
  },
  modalOptionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  clearCacheBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearCacheText: {
    fontSize: DETAIL_LABEL_TEXT,
    fontWeight: '600',
    color: '#e9edef',
  },
  clearCacheTextActive: {
    color: '#25d366',
  },
})

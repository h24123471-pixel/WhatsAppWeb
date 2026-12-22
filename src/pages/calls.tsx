import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { PhoneOff } from 'lucide-react-native'
import {
  WhatsAppBottomNav,
  type WhatsAppNavTab,
} from '../components/shared/whatsapp-bottom-nav'
import { SplitScreenShell } from '../components/shared/split-screen-shell'
import { CallRejectForm } from '../features/call/call-reject-form'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useDevices } from '../hooks/use-devices'

interface CallsPageProps {
  onNavigateTab?: (tab: WhatsAppNavTab) => void
}

const ProfileAvatar = memo(function ProfileAvatar({ deviceId }: { deviceId: string }) {
  const { data: devices } = useDevices()
  const device = useMemo(
    () => devices?.find((item) => item.id === deviceId),
    [devices, deviceId],
  )
  const avatar = useDeviceAvatar(device)
  const initial = useMemo(
    () => (device?.display_name || device?.jid || 'W').trim().slice(0, 1).toUpperCase(),
    [device?.display_name, device?.jid],
  )

  return (
    <View style={styles.profileAvatar}>
      {avatar.data?.url ? (
        <Image
          source={{ uri: avatar.data.url }}
          style={styles.profileAvatarImage}
          resizeMode="cover"
        />
      ) : (
        <Text maxFontSizeMultiplier={1.15} style={styles.profileAvatarText}>
          {initial}
        </Text>
      )}
    </View>
  )
})

export default function CallsPage({ onNavigateTab }: CallsPageProps) {
  const device = useSelectedDevice()
  const [showDetailPane, setShowDetailPane] = useState(true)
  const [mobileShowForm, setMobileShowForm] = useState(false)

  useEffect(() => {
    setMobileShowForm(false)
  }, [device])

  const handleToggleForm = useCallback(() => {
    setShowDetailPane((prev) => !prev)
    setMobileShowForm(true)
  }, [])

  const handleBackSingleDetail = useCallback(() => {
    setMobileShowForm(false)
  }, [])

  const handleSelectTab = useCallback(
    (tab: WhatsAppNavTab) => {
      if (tab !== 'calls') {
        setMobileShowForm(false)
      }
      onNavigateTab?.(tab)
    },
    [onNavigateTab],
  )

  const leftHeader = useMemo(() => {
    if (!device) return null
    return (
      <View style={styles.headerBar}>
        <Text maxFontSizeMultiplier={1.15} style={styles.brandTitle} numberOfLines={1}>
          WhatsApp Calls
        </Text>
        <ProfileAvatar deviceId={device} />
      </View>
    )
  }, [device])

  const leftBody = useMemo(
    () => (
      <ScrollView
        style={styles.controlsScroll}
        contentContainerStyle={styles.controlsScrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled
      >
        <View style={styles.infoCard}>
          <View style={styles.controlBanner}>
            <View style={styles.bannerIconCircle}>
              <PhoneOff size={16} color="#25d366" strokeWidth={2} />
            </View>
            <View style={styles.bannerTextCol}>
              <Text maxFontSizeMultiplier={1.15} style={styles.bannerTitle} numberOfLines={1}>
                Call Controls
              </Text>
              <Text maxFontSizeMultiplier={1.15} style={styles.bannerSub} numberOfLines={2}>
                Reject incoming calls by JID & Call ID
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.openFormBtn,
              (showDetailPane || mobileShowForm) && styles.openFormBtnActive,
            ]}
            onPress={handleToggleForm}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <Text
              maxFontSizeMultiplier={1.15}
              style={[
                styles.openFormBtnText,
                (showDetailPane || mobileShowForm) && styles.openFormBtnTextActive,
              ]}
              numberOfLines={1}
            >
              {showDetailPane ? 'Hide Reject Form' : 'Open Reject Form'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    ),
    [handleToggleForm, mobileShowForm, showDetailPane],
  )

  const rightContent = useMemo(
    () =>
      showDetailPane ? (
        <>
          <View style={styles.detailHeader}>
            <Text maxFontSizeMultiplier={1.15} style={styles.detailTitle} numberOfLines={1}>
              Reject Incoming Call
            </Text>
          </View>
          <ScrollView
            style={styles.detailScroll}
            contentContainerStyle={styles.detailBody}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled
          >
            <CallRejectForm />
          </ScrollView>
        </>
      ) : (
        <View style={styles.emptyDetail}>
          <Text maxFontSizeMultiplier={1.15} style={styles.emptyDetailText}>
            Open the reject call form from the left panel
          </Text>
        </View>
      ),
    [showDetailPane],
  )

  const leftBottomNav = useMemo(
    () => <WhatsAppBottomNav activeTab="calls" onSelectTab={handleSelectTab} />,
    [handleSelectTab],
  )

  if (!device) {
    return (
      <View style={styles.guardRoot}>
        <DeviceGuard />
      </View>
    )
  }

  return (
    <SplitScreenShell
      leftHeader={leftHeader}
      leftBody={leftBody}
      rightContent={rightContent}
      dualScreenTitle="Reject Incoming Call"
      showSingleDetail={mobileShowForm}
      singleDetailTitle="Reject Incoming Call"
      onBackSingleDetail={handleBackSingleDetail}
      showBottomNavInSingleDetail
      leftBottomNav={leftBottomNav}
    />
  )
}

const styles = StyleSheet.create({
  guardRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#075e54',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 22,
    color: '#ffffff',
    flex: 1,
    minWidth: 0,
  },
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#202c33',
    borderWidth: 1.5,
    borderColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileAvatarImage: {
    width: '100%',
    height: '100%',
  },
  profileAvatarText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#25d366',
  },
  controlsScroll: {
    flex: 1,
    minHeight: 0,
  },
  controlsScrollContent: {
    paddingBottom: 6,
  },
  infoCard: {
    backgroundColor: '#111b21',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    padding: 10,
    gap: 10,
  },
  controlBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: '#202c33',
    padding: 10,
  },
  bannerIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e9edef',
  },
  bannerSub: {
    fontSize: 11.5,
    color: '#8696a0',
  },
  openFormBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 9,
    alignItems: 'flex-start',
  },
  openFormBtnActive: {
    borderColor: '#25d366',
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
  },
  openFormBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#e9edef',
  },
  openFormBtnTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  detailHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#111b21',
  },
  detailTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#e9edef',
  },
  detailScroll: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#0b141a',
  },
  detailBody: {
    padding: 14,
    backgroundColor: '#0b141a',
    flexGrow: 1,
  },
  emptyDetail: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  emptyDetailText: {
    fontSize: 12.5,
    color: '#8696a0',
    textAlign: 'center',
  },
})

import { useEffect, useState } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { ArrowLeft, PhoneOff } from 'lucide-react-native'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { SplitScreenShell, SPLIT_SCREEN_MIN_DP } from '../components/shared/split-screen-shell'
import { CallRejectForm } from '../features/call/call-reject-form'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useDevices } from '../hooks/use-devices'

interface CallsPageProps {
  onNavigateTab?: (tab: WhatsAppNavTab) => void
}

function ProfileAvatar({ deviceId }: { deviceId: string }) {
  const { data: devices } = useDevices()
  const device = devices?.find((item) => item.id === deviceId)
  const avatar = useDeviceAvatar(device)
  const initial = (device?.display_name || device?.jid || 'W').trim().slice(0, 1).toUpperCase()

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
}

export default function CallsPage({ onNavigateTab }: CallsPageProps) {
  const device = useSelectedDevice()
  const { width } = useWindowDimensions()
  const safeWidth = width > 0 ? width : 360
  const isDualScreen = safeWidth >= SPLIT_SCREEN_MIN_DP

  const [showDetailPane, setShowDetailPane] = useState(true)
  const [mobileShowForm, setMobileShowForm] = useState(false)

  useEffect(() => {
    if (isDualScreen) {
      setMobileShowForm(false)
    }
  }, [isDualScreen])

  if (!device) {
    return (
      <View style={styles.guardRoot}>
        <DeviceGuard />
      </View>
    )
  }

  const leftHeader = (
    <View style={styles.headerBar}>
      <Text maxFontSizeMultiplier={1.15} style={styles.brandTitle} numberOfLines={2}>
        {'Whatsapp\nCalls'}
      </Text>
      <ProfileAvatar deviceId={device} />
    </View>
  )

  const leftBody = (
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
            (isDualScreen ? showDetailPane : mobileShowForm) && styles.openFormBtnActive,
          ]}
          onPress={() => {
            if (isDualScreen) {
              setShowDetailPane((prev) => !prev)
            } else {
              setMobileShowForm(true)
            }
          }}
          activeOpacity={0.75}
          accessibilityRole="button"
        >
          <Text
            maxFontSizeMultiplier={1.15}
            style={[
              styles.openFormBtnText,
              (isDualScreen ? showDetailPane : mobileShowForm) && styles.openFormBtnTextActive,
            ]}
            numberOfLines={1}
          >
            {isDualScreen
              ? showDetailPane
                ? 'Hide Reject Form'
                : 'Open Reject Form'
              : 'Open Reject Form'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  )

  const rightContent = showDetailPane ? (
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
  )

  if (!isDualScreen && mobileShowForm) {
    return (
      <View style={styles.singleScreenRoot}>
        <View style={styles.singleCard}>
          <View style={styles.mobileFormHeader}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setMobileShowForm(false)}
              activeOpacity={0.75}
              accessibilityRole="button"
            >
              <ArrowLeft size={18} color="#e9edef" strokeWidth={2} />
              <Text maxFontSizeMultiplier={1.15} style={styles.backBtnText} numberOfLines={1}>
                Back
              </Text>
            </TouchableOpacity>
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
        </View>

        <View style={styles.singleBottomNavWrap}>
          <WhatsAppBottomNav
            activeTab="calls"
            onSelectTab={(tab) => onNavigateTab?.(tab)}
          />
        </View>
      </View>
    )
  }

  return (
    <SplitScreenShell
      forceDualScreen={isDualScreen}
      leftHeader={leftHeader}
      leftBody={leftBody}
      leftBottomNav={
        <WhatsAppBottomNav
          activeTab="calls"
          onSelectTab={(tab) => onNavigateTab?.(tab)}
        />
      }
      rightContent={rightContent}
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
  singleScreenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 8,
  },
  singleCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  singleBottomNavWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  mobileFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#111b21',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingRight: 6,
  },
  backBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#e9edef',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
    color: '#e9edef',
    flexShrink: 1,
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

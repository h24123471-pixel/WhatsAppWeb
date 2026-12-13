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
import { ArrowLeft } from 'lucide-react-native'
import type { ChatInfo } from '../api/chat'
import type { NewsletterMetadata } from '../api/newsletter'
import { BroadcastStatusSection } from '../components/updates/broadcast-status-section'
import {
  ChannelDetailPane,
  NewsletterChannelSection,
} from '../components/updates/newsletter-channel-section'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { SplitScreenShell, SPLIT_SCREEN_MIN_DP } from '../components/shared/split-screen-shell'
import { chatDisplayName } from '../features/chat/display-name'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useDevices } from '../hooks/use-devices'

interface UpdatesPageProps {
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

export default function UpdatesPage({ onNavigateTab }: UpdatesPageProps) {
  const device = useSelectedDevice()
  const { width } = useWindowDimensions()
  const safeWidth = width > 0 ? width : 360
  const isDualScreen = safeWidth >= SPLIT_SCREEN_MIN_DP

  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [selectedMeta, setSelectedMeta] = useState<NewsletterMetadata | undefined>(undefined)
  const [mobileChannelOpen, setMobileChannelOpen] = useState(false)

  const selectedChannel = selectedChatForDevice(selection, device)

  useEffect(() => {
    if (isDualScreen) {
      setMobileChannelOpen(false)
    } else if (!selectedChannel) {
      setMobileChannelOpen(false)
    }
  }, [isDualScreen, selectedChannel])

  if (!device) {
    return (
      <View style={styles.guardRoot}>
        <DeviceGuard />
      </View>
    )
  }

  const handleSelectChannel = (chat: ChatInfo, meta?: NewsletterMetadata) => {
    setSelection({ deviceId: device, chat })
    setSelectedMeta(meta)
    if (!isDualScreen) {
      setMobileChannelOpen(true)
    }
  }

  if (!isDualScreen && mobileChannelOpen && selectedChannel) {
    return (
      <View style={styles.singleScreenRoot}>
        <View style={styles.singleCard}>
          <View style={styles.mobileChannelHeader}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => setMobileChannelOpen(false)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Back to updates"
            >
              <ArrowLeft size={18} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
            <Text maxFontSizeMultiplier={1.15} style={styles.mobileChannelTitle} numberOfLines={1}>
              {chatDisplayName(selectedChannel)}
            </Text>
          </View>

          <View style={styles.mobileChannelBody}>
            <ChannelDetailPane
              key={`${device}:${selectedChannel.jid}`}
              chat={selectedChannel}
              meta={selectedMeta}
              deviceId={device}
            />
          </View>
        </View>

        <View style={styles.singleBottomNavWrap}>
          <WhatsAppBottomNav
            activeTab="updates"
            onSelectTab={(tab) => onNavigateTab?.(tab)}
          />
        </View>
      </View>
    )
  }

  const leftHeader = (
    <View style={styles.headerBar}>
      <Text maxFontSizeMultiplier={1.15} style={styles.brandTitle} numberOfLines={2}>
        {'Whatsapp\nUpdates'}
      </Text>
      <ProfileAvatar deviceId={device} />
    </View>
  )

  const leftBody = (
    <ScrollView
      style={styles.sectionsScroll}
      contentContainerStyle={styles.sectionsScrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
    >
      <View style={styles.sectionsStack}>
        <BroadcastStatusSection deviceId={device} />
        <NewsletterChannelSection
          deviceId={device}
          selectedJid={selectedChannel?.jid ?? null}
          onSelectChannel={handleSelectChannel}
        />
      </View>
    </ScrollView>
  )

  const rightContent = selectedChannel ? (
    <ChannelDetailPane
      key={`${device}:${selectedChannel.jid}`}
      chat={selectedChannel}
      meta={selectedMeta}
      deviceId={device}
    />
  ) : (
    <View style={styles.emptyDetail}>
      <Text maxFontSizeMultiplier={1.15} style={styles.emptyDetailText}>
        Select a channel from the left or view a status
      </Text>
    </View>
  )

  return (
    <SplitScreenShell
      forceDualScreen={isDualScreen}
      leftHeader={leftHeader}
      leftBody={leftBody}
      leftBottomNav={
        <WhatsAppBottomNav
          activeTab="updates"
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
  mobileChannelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  backBtn: {
    padding: 4,
  },
  mobileChannelTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '700',
    color: '#e9edef',
  },
  mobileChannelBody: {
    flex: 1,
    minHeight: 0,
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
  sectionsScroll: {
    flex: 1,
    minHeight: 0,
  },
  sectionsScrollContent: {
    paddingBottom: 6,
  },
  sectionsStack: {
    gap: 10,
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

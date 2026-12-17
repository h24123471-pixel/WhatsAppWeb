import { useEffect, useState } from 'react'
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { ChatInfo } from '../../api/chat'
import type { NewsletterMetadata } from '../../api/newsletter'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../shared/whatsapp-bottom-nav'
import { SplitScreenShell } from '../shared/split-screen-shell'
import { chatDisplayName } from '../../features/chat/display-name'
import { selectedChatForDevice, type ChatSelection } from '../../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../../hooks/use-device-guard'
import { useDeviceAvatar } from '../../hooks/use-device-avatar'
import { useDevices } from '../../hooks/use-devices'

export interface UpdatesScreenBodyProps {
  onNavigateTab?: (tab: WhatsAppNavTab) => void
  renderBroadcastSection: (deviceId: string) => React.ReactNode
  renderChannelSection: (params: {
    deviceId: string
    selectedJid: string | null
    onSelectChannel: (chat: ChatInfo, meta?: NewsletterMetadata) => void
  }) => React.ReactNode
  renderChannelDetail: (params: {
    deviceId: string
    chat: ChatInfo
    meta?: NewsletterMetadata
  }) => React.ReactNode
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

export function UpdatesScreenBody({
  onNavigateTab,
  renderBroadcastSection,
  renderChannelSection,
  renderChannelDetail,
}: UpdatesScreenBodyProps) {
  const device = useSelectedDevice()
  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [selectedMeta, setSelectedMeta] = useState<NewsletterMetadata | undefined>(undefined)
  const [mobileChannelOpen, setMobileChannelOpen] = useState(false)

  const selectedChannel = selectedChatForDevice(selection, device)

  useEffect(() => {
    if (!selectedChannel) {
      setMobileChannelOpen(false)
      setSelectedMeta(undefined)
    }
  }, [selectedChannel])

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
    setMobileChannelOpen(true)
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
        {renderBroadcastSection(device)}
        {renderChannelSection({
          deviceId: device,
          selectedJid: selectedChannel?.jid ?? null,
          onSelectChannel: handleSelectChannel,
        })}
      </View>
    </ScrollView>
  )

  const rightContent = selectedChannel ? (
    renderChannelDetail({
      deviceId: device,
      chat: selectedChannel,
      meta: selectedMeta,
    })
  ) : (
    <View style={styles.emptyDetail}>
      <Text maxFontSizeMultiplier={1.15} style={styles.emptyDetailText}>
        Select a channel from the left or view a status
      </Text>
    </View>
  )

  return (
    <SplitScreenShell
      leftHeader={leftHeader}
      leftBody={leftBody}
      rightContent={rightContent}
      showSingleDetail={mobileChannelOpen && Boolean(selectedChannel)}
      singleDetailTitle={selectedChannel ? chatDisplayName(selectedChannel) : undefined}
      onBackSingleDetail={() => setMobileChannelOpen(false)}
      showBottomNavInSingleDetail
      leftBottomNav={
        <WhatsAppBottomNav
          activeTab="updates"
          onSelectTab={(tab) => onNavigateTab?.(tab)}
        />
      }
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

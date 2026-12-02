import { useRef, useState, type ComponentRef } from 'react'
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { ChatInfo } from '../api/chat'
import type { NewsletterMetadata } from '../api/newsletter'
import { BroadcastStatusSection } from '../components/updates/broadcast-status-section'
import {
  ChannelDetailPane,
  NewsletterChannelSection,
} from '../components/updates/newsletter-channel-section'
import { WhatsAppBottomNav } from '../components/shared/whatsapp-bottom-nav'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useDevices } from '../hooks/use-devices'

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
        <Text style={styles.profileAvatarText}>{initial}</Text>
      )}
    </View>
  )
}

export default function UpdatesPage() {
  const device = useSelectedDevice()
  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [selectedMeta, setSelectedMeta] = useState<NewsletterMetadata | undefined>(undefined)
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null)

  const selectedChannel = selectedChatForDevice(selection, device)

  if (!device) {
    return (
      <ScrollView style={styles.screenRoot} contentContainerStyle={styles.guardContent}>
        <DeviceGuard />
      </ScrollView>
    )
  }

  const handleSelectChannel = (chat: ChatInfo, meta?: NewsletterMetadata) => {
    setSelection({ deviceId: device, chat })
    setSelectedMeta(meta)
    scrollViewRef.current?.scrollTo({ y: 0, animated: true })
  }

  return (
    <View style={styles.screenRoot}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.listCard}>
          <View style={styles.headerBar}>
            <Text style={styles.brandTitle}>{'Whatsapp\nUpdates'}</Text>
            <ProfileAvatar deviceId={device} />
          </View>

          <View style={styles.sectionsBody}>
            <BroadcastStatusSection deviceId={device} />
            <NewsletterChannelSection
              deviceId={device}
              selectedJid={selectedChannel?.jid ?? null}
              onSelectChannel={handleSelectChannel}
            />
          </View>
        </View>

        <View style={styles.detailCard}>
          {selectedChannel ? (
            <ChannelDetailPane
              key={`${device}:${selectedChannel.jid}`}
              chat={selectedChannel}
              meta={selectedMeta}
              deviceId={device}
            />
          ) : (
            <View style={styles.emptyDetail}>
              <Text style={styles.emptyDetailText}>
                Select a channel from the left or view a status
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <WhatsAppBottomNav activeTab="updates" />
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 14,
  },
  guardContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  listCard: {
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
    color: '#e9edef',
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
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
    fontSize: 16,
    fontWeight: '700',
    color: '#25d366',
  },
  sectionsBody: {
    padding: 12,
    gap: 12,
    backgroundColor: '#0b141a',
  },
  detailCard: {
    minHeight: 320,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  emptyDetail: {
    flex: 1,
    minHeight: 320,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyDetailText: {
    fontSize: 13.5,
    color: '#8696a0',
    textAlign: 'center',
  },
})

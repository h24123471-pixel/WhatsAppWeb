import { useState } from 'react'
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { ChatInfo } from '../api/chat'
import type { NewsletterMetadata } from '../api/newsletter'
import { BroadcastStatusSection } from '../components/updates/broadcast-status-section'
import {
  ChannelDetailPane,
  NewsletterChannelSection,
} from '../components/updates/newsletter-channel-section'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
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
        <Text style={styles.profileAvatarText}>{initial}</Text>
      )}
    </View>
  )
}

export default function UpdatesPage({ onNavigateTab }: UpdatesPageProps) {
  const device = useSelectedDevice()
  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [selectedMeta, setSelectedMeta] = useState<NewsletterMetadata | undefined>(undefined)

  const selectedChannel = selectedChatForDevice(selection, device)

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
  }

  return (
    <View style={styles.screenRoot}>
      <View style={styles.splitRow}>
        {/* KUSHOTO: Header fixed juu, status na channels zinascroll katikati, BottomNav fixed chini */}
        <View style={styles.leftPane}>
          <View style={styles.listCard}>
            <View style={styles.headerBar}>
              <Text style={styles.brandTitle} numberOfLines={2}>
                {'Whatsapp\nUpdates'}
              </Text>
              <ProfileAvatar deviceId={device} />
            </View>

            <View style={styles.listBody}>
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
            </View>
          </View>

          <View style={styles.leftBottomNavWrap}>
            <WhatsAppBottomNav
              activeTab="updates"
              onSelectTab={(tab) => onNavigateTab?.(tab)}
            />
          </View>
        </View>

        {/* KULIA: Pane ya detail imefungwa ndani ya frame kama conversationCard */}
        <View style={styles.rightPane}>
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
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  guardRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  splitRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  leftPane: {
    width: '44%',
    minWidth: 165,
    gap: 8,
  },
  listCard: {
    flex: 1,
    minHeight: 0,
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
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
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
  listBody: {
    flex: 1,
    minHeight: 0,
    padding: 8,
    backgroundColor: '#0b141a',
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
  leftBottomNavWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  rightPane: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  detailCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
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

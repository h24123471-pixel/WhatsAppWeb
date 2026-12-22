import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import type { ChatInfo } from '../api/chat'
import type { NewsletterMetadata } from '../api/newsletter'
import {
  SplitScreenShell,
  type ShellCardStyleConfig,
} from '../components/shared/split-screen-shell'
import {
  WhatsAppBottomNav,
  type WhatsAppNavTab,
} from '../components/shared/whatsapp-bottom-nav'
import { BroadcastStatusSection } from '../components/updates/broadcast-status-section'
import {
  ChannelDetailPane,
  NewsletterChannelSection,
} from '../components/updates/newsletter-channel-section'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'

interface UpdatesPageProps {
  onNavigateTab?: (tab: WhatsAppNavTab) => void
}

interface SelectedChannel {
  chat: ChatInfo
  meta?: NewsletterMetadata
}

const UPDATES_SHELL_CARD_CONFIG: Partial<ShellCardStyleConfig> = {
  cardBorderWidth: 0,
  cardBorderRadius: 0,
}

export default function UpdatesPage({ onNavigateTab }: UpdatesPageProps) {
  const device = useSelectedDevice()
  const [selectedChannel, setSelectedChannel] = useState<SelectedChannel | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  useEffect(() => {
    setSelectedChannel(null)
    setDetailOpen(false)
  }, [device])

  const handleSelectChannel = useCallback((chat: ChatInfo, meta?: NewsletterMetadata) => {
    setSelectedChannel({ chat, meta })
    setDetailOpen(true)
  }, [])

  const handleBackDetail = useCallback(() => {
    setDetailOpen(false)
  }, [])

  const handleNavigateTab = useCallback(
    (tab: WhatsAppNavTab) => {
      if (tab !== 'updates') {
        setDetailOpen(false)
      }
      onNavigateTab?.(tab)
    },
    [onNavigateTab],
  )

  const leftBody = useMemo(() => {
    if (!device) return null
    return (
      <View style={styles.listColumn}>
        <BroadcastStatusSection deviceId={device} />
        <NewsletterChannelSection
          deviceId={device}
          selectedJid={selectedChannel?.chat.jid ?? null}
          onSelectChannel={handleSelectChannel}
        />
      </View>
    )
  }, [device, handleSelectChannel, selectedChannel?.chat.jid])

  const rightContent = useMemo(() => {
    if (!device || !selectedChannel) return null
    return (
      <ChannelDetailPane
        key={`${device}:${selectedChannel.chat.jid}`}
        chat={selectedChannel.chat}
        meta={selectedChannel.meta}
        deviceId={device}
      />
    )
  }, [device, selectedChannel])

  const bottomNav = useMemo(
    () => <WhatsAppBottomNav activeTab="updates" onSelectTab={handleNavigateTab} />,
    [handleNavigateTab],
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
      leftHeader={null}
      leftBody={leftBody}
      leftBottomNav={bottomNav}
      rightContent={rightContent}
      dualScreenTitle={selectedChannel?.chat.name ?? 'Channel'}
      showSingleDetail={detailOpen && Boolean(selectedChannel)}
      singleDetailTitle={selectedChannel?.chat.name ?? 'Channel'}
      onBackSingleDetail={handleBackDetail}
      cardConfig={UPDATES_SHELL_CARD_CONFIG}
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
  listColumn: {
    flex: 1,
    minHeight: 0,
    gap: 8,
  },
})

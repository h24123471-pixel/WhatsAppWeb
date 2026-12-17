import type { ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import type { ChatInfo } from '../../api/chat'
import type { NewsletterMetadata } from '../../api/newsletter'
import { SplitScreenShell } from '../shared/split-screen-shell'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../shared/whatsapp-bottom-nav'
import { UpdatesEmptyDetail } from '../ui/update/UpdatesEmptyDetail'
import { UpdatesHeaderBar } from '../ui/update/UpdatesHeaderBar'
import { chatDisplayName } from '../../features/chat/display-name'
import { DeviceGuard, useSelectedDevice } from '../../hooks/use-device-guard'
import { useUpdatesChannelSelection } from '../../hooks/use-updates-channel-selection'

export interface UpdatesScreenBodyProps {
  onNavigateTab?: (tab: WhatsAppNavTab) => void
  renderBroadcastSection: (deviceId: string) => ReactNode
  renderChannelSection: (params: {
    deviceId: string
    selectedJid: string | null
    onSelectChannel: (chat: ChatInfo, meta?: NewsletterMetadata) => void
  }) => ReactNode
  renderChannelDetail: (params: {
    deviceId: string
    chat: ChatInfo
    meta?: NewsletterMetadata
  }) => ReactNode
}

export function UpdatesScreenBody({
  onNavigateTab,
  renderBroadcastSection,
  renderChannelSection,
  renderChannelDetail,
}: UpdatesScreenBodyProps) {
  const device = useSelectedDevice()
  const {
    selectedChannel,
    selectedMeta,
    mobileChannelOpen,
    handleSelectChannel,
    closeMobileChannel,
  } = useUpdatesChannelSelection(device)

  if (!device) {
    return (
      <View style={styles.guardRoot}>
        <DeviceGuard />
      </View>
    )
  }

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
    <UpdatesEmptyDetail />
  )

  return (
    <SplitScreenShell
      leftHeader={<UpdatesHeaderBar deviceId={device} />}
      leftBody={leftBody}
      rightContent={rightContent}
      showSingleDetail={mobileChannelOpen && Boolean(selectedChannel)}
      singleDetailTitle={selectedChannel ? chatDisplayName(selectedChannel) : undefined}
      onBackSingleDetail={closeMobileChannel}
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
})

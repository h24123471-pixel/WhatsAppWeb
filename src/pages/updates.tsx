import type { ChatInfo } from '../api/chat'
import type { NewsletterMetadata } from '../api/newsletter'
import type { WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { UpdatesScreenBody } from '../components/updates/UpdatesScreenBody'
import { BroadcastStatusSection } from '../components/updates/broadcast-status-section'
import {
  ChannelDetailPane,
  NewsletterChannelSection,
} from '../components/updates/newsletter-channel-section'

interface UpdatesPageProps {
  onNavigateTab?: (tab: WhatsAppNavTab) => void
}

export default function UpdatesPage({ onNavigateTab }: UpdatesPageProps) {
  return (
    <UpdatesScreenBody
      onNavigateTab={onNavigateTab}
      renderBroadcastSection={(deviceId: string) => (
        <BroadcastStatusSection deviceId={deviceId} />
      )}
      renderChannelSection={({
        deviceId,
        selectedJid,
        onSelectChannel,
      }: {
        deviceId: string
        selectedJid: string | null
        onSelectChannel: (chat: ChatInfo, meta?: NewsletterMetadata) => void
      }) => (
        <NewsletterChannelSection
          deviceId={deviceId}
          selectedJid={selectedJid}
          onSelectChannel={onSelectChannel}
        />
      )}
      renderChannelDetail={({
        deviceId,
        chat,
        meta,
      }: {
        deviceId: string
        chat: ChatInfo
        meta?: NewsletterMetadata
      }) => (
        <ChannelDetailPane
          key={`${deviceId}:${chat.jid}`}
          chat={chat}
          meta={meta}
          deviceId={deviceId}
        />
      )}
    />
  )
}

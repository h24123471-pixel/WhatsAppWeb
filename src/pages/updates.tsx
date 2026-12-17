import type { WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { UpdatesScreenBody } from '../components/update/UpdatesScreenBody'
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
      renderBroadcastSection={(deviceId) => <BroadcastStatusSection deviceId={deviceId} />}
      renderChannelSection={({ deviceId, selectedJid, onSelectChannel }) => (
        <NewsletterChannelSection
          deviceId={deviceId}
          selectedJid={selectedJid}
          onSelectChannel={onSelectChannel}
        />
      )}
      renderChannelDetail={({ deviceId, chat, meta }) => (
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

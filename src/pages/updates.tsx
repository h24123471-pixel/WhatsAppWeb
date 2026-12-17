import type { WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { UpdatesWorkspace } from '../components/update/UpdatesWorkspace'

interface UpdatesPageProps {
  onNavigateTab?: (tab: WhatsAppNavTab) => void
}

export default function UpdatesPage({ onNavigateTab }: UpdatesPageProps) {
  return <UpdatesWorkspace onNavigateTab={onNavigateTab} />
}

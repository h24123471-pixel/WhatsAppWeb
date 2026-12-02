import { useNavigate } from 'react-router-dom'
import { CircleDashed, MessageSquare, Phone, Users } from 'lucide-react'
import { cn } from '@/lib/utils'

export type WhatsAppNavTab = 'chats' | 'updates' | 'communities' | 'calls'

const NAV_ITEMS = [
  { id: 'chats' as const, path: '/chats', icon: MessageSquare, label: 'Chats' },
  { id: 'updates' as const, path: '/updates', icon: CircleDashed, label: 'Updates' },
  { id: 'communities' as const, path: '/communities', icon: Users, label: 'Communities' },
  { id: 'calls' as const, path: '/calls', icon: Phone, label: 'Calls' },
]

export function WhatsAppBottomNav({ activeTab }: { activeTab: WhatsAppNavTab }) {
  const navigate = useNavigate()

  return (
    <nav className="wa-nav-tabs" aria-label="Navigation">
      {NAV_ITEMS.map((tab) => {
        const Icon = tab.icon
        return (
          <button
            key={tab.id}
            type="button"
            className={cn('wa-nav-tab', activeTab === tab.id && 'active')}
            onClick={() => navigate(tab.path)}
          >
            <Icon className="size-4" />
            <span>{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}

export type ComposerTrayActionId =
  | 'document'
  | 'camera'
  | 'gallery'
  | 'payments'
  | 'catalogue'
  | 'quick-reply'
  | 'location'
  | 'contact'
  | 'poll'
  | 'event'

export interface TrayItemConfig {
  id: ComposerTrayActionId
  label: string
  iconBg: string
  iconColor: string
  borderColor: string
  badge?: string
}

export const TRAY_ITEMS: TrayItemConfig[] = [
  {
    id: 'document',
    label: 'Document',
    iconBg: 'rgba(99, 102, 241, 0.2)',
    iconColor: '#818cf8',
    borderColor: 'rgba(129, 140, 248, 0.3)',
  },
  {
    id: 'camera',
    label: 'Camera',
    iconBg: 'rgba(244, 63, 94, 0.2)',
    iconColor: '#fb7185',
    borderColor: 'rgba(251, 113, 133, 0.3)',
  },
  {
    id: 'gallery',
    label: 'Gallery',
    iconBg: 'rgba(168, 85, 247, 0.2)',
    iconColor: '#c084fc',
    borderColor: 'rgba(192, 132, 252, 0.3)',
  },
  {
    id: 'payments',
    label: 'Payments',
    iconBg: 'rgba(20, 184, 166, 0.2)',
    iconColor: '#2dd4bf',
    borderColor: 'rgba(45, 212, 191, 0.3)',
  },
  {
    id: 'catalogue',
    label: 'Catalogue',
    iconBg: 'rgba(16, 185, 129, 0.2)',
    iconColor: '#34d399',
    borderColor: 'rgba(52, 211, 153, 0.3)',
    badge: 'New',
  },
  {
    id: 'quick-reply',
    label: 'Quick Reply',
    iconBg: 'rgba(245, 158, 11, 0.2)',
    iconColor: '#fbbf24',
    borderColor: 'rgba(251, 191, 36, 0.3)',
  },
  {
    id: 'location',
    label: 'Location',
    iconBg: 'rgba(37, 211, 102, 0.2)',
    iconColor: '#25d366',
    borderColor: 'rgba(37, 211, 102, 0.35)',
  },
  {
    id: 'contact',
    label: 'Contact',
    iconBg: 'rgba(14, 165, 233, 0.2)',
    iconColor: '#38bdf8',
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  {
    id: 'poll',
    label: 'Poll',
    iconBg: 'rgba(249, 115, 22, 0.2)',
    iconColor: '#fb923c',
    borderColor: 'rgba(251, 146, 60, 0.3)',
  },
  {
    id: 'event',
    label: 'Event',
    iconBg: 'rgba(236, 72, 153, 0.2)',
    iconColor: '#f472b6',
    borderColor: 'rgba(244, 114, 182, 0.3)',
  },
]

export const QUICK_REPLIES = [
  'Nipo hewani sasa hivi.',
  'Asante sana kwa taarifa!',
  'Nitakujibu baada ya dakika chache.',
  'Sawa, imeeleweka vizuri.',
]

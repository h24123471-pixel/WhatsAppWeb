import {
  BarChart2,
  Calendar,
  Camera,
  CreditCard,
  FileText,
  Image as ImageIcon,
  MapPin,
  Store,
  User,
  Zap,
} from 'lucide-react-native'
import type { ComposerTrayActionId } from './tray-items.config'

export function TrayActionIcon({ id, color }: { id: ComposerTrayActionId; color: string }) {
  const strokeWidth = 2

  switch (id) {
    case 'document':
      return <FileText size={20} color={color} strokeWidth={strokeWidth} />
    case 'camera':
      return <Camera size={20} color={color} strokeWidth={strokeWidth} />
    case 'gallery':
      return <ImageIcon size={20} color={color} strokeWidth={strokeWidth} />
    case 'payments':
      return <CreditCard size={20} color={color} strokeWidth={strokeWidth} />
    case 'catalogue':
      return <Store size={20} color={color} strokeWidth={strokeWidth} />
    case 'quick-reply':
      return <Zap size={20} color={color} strokeWidth={strokeWidth} />
    case 'location':
      return <MapPin size={20} color={color} strokeWidth={strokeWidth} />
    case 'contact':
      return <User size={20} color={color} strokeWidth={strokeWidth} />
    case 'poll':
      return <BarChart2 size={20} color={color} strokeWidth={strokeWidth} />
    case 'event':
      return <Calendar size={20} color={color} strokeWidth={strokeWidth} />
  }
}

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { CircleDot, MessageSquare, Phone } from 'lucide-react-native'
import { DpScaleView } from '../layout/dp-scale'

export type WhatsAppNavTab = 'chats' | 'updates' | 'calls'

export type WhatsAppNavPath = '/chats' | '/updates' | '/calls'

interface NavItemConfig {
  id: WhatsAppNavTab
  path: WhatsAppNavPath
  label: string
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'chats', path: '/chats', label: 'Chats' },
  { id: 'updates', path: '/updates', label: 'Updates' },
  { id: 'calls', path: '/calls', label: 'Calls' },
]

function NavTabIcon({ id, isActive }: { id: WhatsAppNavTab; isActive: boolean }) {
  const color = isActive ? '#25d366' : '#8696a0'
  const strokeWidth = isActive ? 2.2 : 2

  switch (id) {
    case 'chats':
      return <MessageSquare size={18} color={color} strokeWidth={strokeWidth} />
    case 'updates':
      return <CircleDot size={18} color={color} strokeWidth={strokeWidth} />
    case 'calls':
      return <Phone size={18} color={color} strokeWidth={strokeWidth} />
  }
}

export function WhatsAppBottomNav({
  activeTab,
  onSelectTab,
  onNavigate,
}: {
  activeTab: WhatsAppNavTab
  chatsUnreadCount?: number
  onSelectTab?: (tab: WhatsAppNavTab, path: WhatsAppNavPath) => void
  onNavigate?: (path: WhatsAppNavPath) => void
}) {
  const handlePress = (tab: NavItemConfig) => {
    if (onSelectTab) {
      onSelectTab(tab.id, tab.path)
    }
    onNavigate?.(tab.path)
  }

  return (
    <View style={styles.navRoot}>
      <DpScaleView style={styles.scaleFrame}>
        <View style={styles.navBar} accessibilityRole="tablist">
          {NAV_ITEMS.map((tab) => {
            const isActive = activeTab === tab.id

            return (
              <TouchableOpacity
                key={tab.id}
                style={styles.tabItem}
                onPress={() => handlePress(tab)}
                activeOpacity={0.75}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={tab.label}
              >
                <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                  <NavTabIcon id={tab.id} isActive={isActive} />
                </View>
                <Text
                  style={[styles.label, isActive && styles.labelActive]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </DpScaleView>
    </View>
  )
}

const styles = StyleSheet.create({
  navRoot: {
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    overflow: 'hidden',
  },
  scaleFrame: {
    width: '100%',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  iconPill: {
    position: 'relative',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
  },
  label: {
    fontSize: 11.5,
    fontWeight: '500',
    lineHeight: 15,
    color: '#8696a0',
  },
  labelActive: {
    color: '#25d366',
    fontWeight: '600',
  },
})

import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'

export type WhatsAppNavTab = 'chats' | 'updates' | 'communities' | 'calls'

export type WhatsAppNavPath = '/chats' | '/updates' | '/communities' | '/calls'

interface NavItemConfig {
  id: WhatsAppNavTab
  path: WhatsAppNavPath
  glyph: string
  label: string
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'chats', path: '/chats', glyph: '💬', label: 'Chats' },
  { id: 'updates', path: '/updates', glyph: '◔', label: 'Updates' },
  { id: 'communities', path: '/communities', glyph: '👥', label: 'Communities' },
  { id: 'calls', path: '/calls', glyph: '📞', label: 'Calls' },
]

export function WhatsAppBottomNav({
  activeTab,
  onSelectTab,
  onNavigate,
}: {
  activeTab: WhatsAppNavTab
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
              <Text style={[styles.glyph, isActive && styles.glyphActive]}>{tab.glyph}</Text>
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
  )
}

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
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
    paddingHorizontal: 14,
    paddingVertical: 3,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
  },
  glyph: {
    fontSize: 16,
    lineHeight: 20,
    color: '#8696a0',
  },
  glyphActive: {
    color: '#25d366',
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

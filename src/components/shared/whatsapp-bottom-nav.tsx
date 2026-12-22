import { memo, useCallback, useMemo } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { CircleDot, MessageSquare, Phone } from 'lucide-react-native'

export type WhatsAppNavTab = 'chats' | 'updates' | 'calls'

export type WhatsAppNavPath = '/chats' | '/updates' | '/calls'

export type WhatsAppNavVariant = 'bottom' | 'top'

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

const NavTabIcon = memo(function NavTabIcon({
  id,
  isActive,
  variant,
}: {
  id: WhatsAppNavTab
  isActive: boolean
  variant: WhatsAppNavVariant
}) {
  const color =
    variant === 'top'
      ? isActive
        ? '#ffffff'
        : 'rgba(255, 255, 255, 0.72)'
      : isActive
        ? '#25d366'
        : '#8696a0'
  const strokeWidth = isActive ? 2.2 : 2

  switch (id) {
    case 'chats':
      return <MessageSquare size={17} color={color} strokeWidth={strokeWidth} />
    case 'updates':
      return <CircleDot size={17} color={color} strokeWidth={strokeWidth} />
    case 'calls':
      return <Phone size={17} color={color} strokeWidth={strokeWidth} />
  }
})

export function WhatsAppBottomNav({
  activeTab,
  chatsUnreadCount = 0,
  variant = 'bottom',
  onSelectTab,
  onNavigate,
}: {
  activeTab: WhatsAppNavTab
  chatsUnreadCount?: number
  variant?: WhatsAppNavVariant
  onSelectTab?: (tab: WhatsAppNavTab, path: WhatsAppNavPath) => void
  onNavigate?: (path: WhatsAppNavPath) => void
}) {
  const isTop = variant === 'top'

  const handlePress = useCallback(
    (tab: NavItemConfig) => {
      onSelectTab?.(tab.id, tab.path)
      onNavigate?.(tab.path)
    },
    [onNavigate, onSelectTab],
  )

  const unreadBadgeText = useMemo(() => {
    if (chatsUnreadCount <= 0) return null
    return chatsUnreadCount > 99 ? '99+' : String(chatsUnreadCount)
  }, [chatsUnreadCount])

  return (
    <View
      style={[styles.navBar, isTop ? styles.navBarTop : styles.navBarBottom]}
      accessibilityRole="tablist"
    >
      {NAV_ITEMS.map((tab) => {
        const isActive = activeTab === tab.id
        const showBadge = tab.id === 'chats' && unreadBadgeText !== null

        return (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tabItem, isTop && styles.tabItemTop]}
            onPress={() => handlePress(tab)}
            activeOpacity={0.75}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={tab.label}
          >
            {isTop ? (
              <View style={styles.topTabContent}>
                <View style={styles.topTabRow}>
                  <NavTabIcon id={tab.id} isActive={isActive} variant="top" />
                  <Text
                    style={[styles.topLabel, isActive && styles.topLabelActive]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {tab.label.toUpperCase()}
                  </Text>
                  {showBadge ? (
                    <View style={styles.topBadge}>
                      <Text style={styles.badgeText} numberOfLines={1}>
                        {unreadBadgeText}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View
                  style={[
                    styles.topIndicator,
                    isActive && styles.topIndicatorActive,
                  ]}
                />
              </View>
            ) : (
              <>
                <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                  <NavTabIcon id={tab.id} isActive={isActive} variant="bottom" />
                  {showBadge ? (
                    <View style={styles.bottomBadge}>
                      <Text style={styles.badgeText} numberOfLines={1}>
                        {unreadBadgeText}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  style={[styles.label, isActive && styles.labelActive]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {tab.label}
                </Text>
              </>
            )}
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
  },
  navBarBottom: {
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    paddingTop: 6,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
  navBarTop: {
    backgroundColor: '#075e54',
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  tabItemTop: {
    gap: 0,
    paddingVertical: 0,
  },
  topTabContent: {
    width: '100%',
    alignItems: 'center',
  },
  topTabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  topLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  topLabelActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
  topIndicator: {
    width: '100%',
    height: 3,
    backgroundColor: 'transparent',
  },
  topIndicatorActive: {
    backgroundColor: '#ffffff',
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
  bottomBadge: {
    position: 'absolute',
    top: -1,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBadge: {
    minWidth: 17,
    height: 17,
    borderRadius: 8.5,
    paddingHorizontal: 4,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#075e54',
    lineHeight: 12,
  },
})

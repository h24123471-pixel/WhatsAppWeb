import { useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { DeviceSwitcher } from './device-switcher'
import { Logo } from './logo'
import { WsBadge } from './ws-badge'
import { PasskeyDialog } from '../../features/session/passkey-dialog'
import { useAppInfo } from '../../hooks/use-app-info'
import { useConnection } from '../../stores/connection'

export type AppShellRoute =
  | '/'
  | '/connect'
  | '/messaging'
  | '/scheduled'
  | '/chats'
  | '/groups'
  | '/account'
  | '/misc'
  | '/settings'

interface NavItemConfig {
  to: AppShellRoute
  label: string
  glyph: string
}

interface NavGroupConfig {
  label: string
  items: NavItemConfig[]
}

const NAV_GROUPS: NavGroupConfig[] = [
  {
    label: 'Overview',
    items: [{ to: '/', label: 'Devices', glyph: '📱' }],
  },
  {
    label: 'Messaging',
    items: [
      { to: '/messaging', label: 'Messaging', glyph: '➤' },
      { to: '/scheduled', label: 'Scheduled', glyph: '🕒' },
      { to: '/chats', label: 'Chats', glyph: '💬' },
    ],
  },
  {
    label: 'Directory',
    items: [
      { to: '/groups', label: 'Groups', glyph: '👥' },
      { to: '/account', label: 'Account', glyph: '👤' },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/misc', label: 'Channels & Calls', glyph: '🔧' },
      { to: '/settings', label: 'Settings', glyph: '⚙' },
    ],
  },
]

function NavContent({
  currentPath,
  onSelectRoute,
}: {
  currentPath: string
  onSelectRoute: (to: AppShellRoute) => void
}) {
  const { data: info } = useAppInfo()

  return (
    <View style={styles.navGroups}>
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter(
          ({ to }) => to !== '/scheduled' || Boolean(info?.scheduled_sends),
        )
        if (visibleItems.length === 0) return null

        return (
          <View key={group.label} style={styles.navGroup}>
            <Text style={styles.navGroupLabel}>{group.label}</Text>
            {visibleItems.map(({ to, label, glyph }) => {
              const isActive = currentPath === to
              return (
                <TouchableOpacity
                  key={to}
                  style={[styles.navItem, isActive && styles.navItemActive]}
                  onPress={() => onSelectRoute(to)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.navGlyph, isActive && styles.navGlyphActive]}>{glyph}</Text>
                  <Text
                    style={[styles.navLabel, isActive && styles.navLabelActive]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        )
      })}
    </View>
  )
}

export function AppShell({
  currentPath = '/',
  onNavigate,
  onDisconnected,
  children,
}: {
  currentPath?: string
  onNavigate?: (to: AppShellRoute) => void
  onDisconnected?: () => void
  children?: ReactNode
}) {
  const status = useConnection((state) => state.status)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const go = (to: AppShellRoute) => {
    setDrawerOpen(false)
    onNavigate?.(to)
  }

  if (status === 'booting') {
    return (
      <View style={styles.bootContainer}>
        <ActivityIndicator size="large" color="#25d366" />
      </View>
    )
  }

  if (status !== 'connected') {
    onDisconnected?.()
    return null
  }

  return (
    <View style={styles.root}>
      <Modal
        visible={drawerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={styles.drawerOverlay}>
          <View style={styles.drawerPanel}>
            <View style={styles.drawerHeader}>
              <Logo />
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setDrawerOpen(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.drawerScroll} contentContainerStyle={styles.drawerScrollPad}>
              <NavContent currentPath={currentPath} onSelectRoute={go} />
            </ScrollView>
          </View>
          <Pressable style={styles.drawerBackdrop} onPress={() => setDrawerOpen(false)} />
        </View>
      </Modal>

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.menuBtn}
            onPress={() => setDrawerOpen(true)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Open navigation"
          >
            <Text style={styles.menuGlyph}>☰</Text>
          </TouchableOpacity>
          <Logo />
        </View>

        <View style={styles.headerRight}>
          <DeviceSwitcher />
          <WsBadge />
        </View>
      </View>

      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.contentInner}>{children}</View>
      </ScrollView>

      <PasskeyDialog />
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  bootContainer: {
    flex: 1,
    backgroundColor: '#0b141a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 12,
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  menuBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202c33',
  },
  menuGlyph: {
    fontSize: 16,
    color: '#e9edef',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mainScroll: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  mainContent: {
    padding: 16,
    paddingBottom: 28,
  },
  contentInner: {
    width: '100%',
    maxWidth: 1024,
    alignSelf: 'center',
    gap: 20,
  },
  drawerOverlay: {
    flex: 1,
    flexDirection: 'row',
  },
  drawerPanel: {
    width: 280,
    maxWidth: '82%',
    height: '100%',
    backgroundColor: '#111b21',
    borderRightWidth: 1,
    borderRightColor: '#222e35',
  },
  drawerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.72)',
  },
  drawerHeader: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202c33',
  },
  closeBtnText: {
    fontSize: 14,
    color: '#e9edef',
  },
  drawerScroll: {
    flex: 1,
  },
  drawerScrollPad: {
    paddingHorizontal: 10,
    paddingVertical: 14,
  },
  navGroups: {
    flexDirection: 'column',
    gap: 16,
  },
  navGroup: {
    flexDirection: 'column',
    gap: 4,
  },
  navGroupLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: '#8696a0',
    paddingHorizontal: 12,
    marginBottom: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999,
  },
  navItemActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
  },
  navGlyph: {
    fontSize: 15,
    color: '#8696a0',
  },
  navGlyphActive: {
    color: '#25d366',
  },
  navLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#8696a0',
  },
  navLabelActive: {
    color: '#e9edef',
    fontWeight: '600',
  },
})

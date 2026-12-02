import { useState } from 'react'
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useDeviceAvatar } from '../../hooks/use-device-avatar'
import { useDevices } from '../../hooks/use-devices'

// Badilisha namba hii (kwa dp): punguza mfano 124 au ongeza mfano 170
const MENU_WIDTH = 136

export type ProfileMenuRoute =
  | '/account'
  | '/scheduled'
  | '/contact?mode=new-group'
  | '/settings'

function ProfileAvatar({ deviceId }: { deviceId: string }) {
  const { data: devices } = useDevices()
  const device = devices?.find((item) => item.id === deviceId)
  const avatar = useDeviceAvatar(device)

  return (
    <View style={styles.avatarCircle}>
      {avatar.data?.url ? (
        <Image
          source={{ uri: avatar.data.url }}
          style={styles.avatarImage}
          resizeMode="cover"
        />
      ) : (
        <Text style={styles.avatarFallback}>👤</Text>
      )}
    </View>
  )
}

export function ProfileMenu({
  deviceId,
  onAccount,
  onScheduled,
  onNewGroup,
  onSettings,
  onNavigate,
  style,
}: {
  deviceId: string
  onAccount?: () => void
  onScheduled?: () => void
  onNewGroup?: () => void
  onSettings?: () => void
  onNavigate?: (route: ProfileMenuRoute) => void
  style?: StyleProp<ViewStyle>
}) {
  const [open, setOpen] = useState(false)

  const go = (customHandler: (() => void) | undefined, fallbackRoute: ProfileMenuRoute) => {
    setOpen(false)
    if (customHandler) {
      customHandler()
    } else {
      onNavigate?.(fallbackRoute)
    }
  }

  return (
    <View style={[styles.container, style]}>
      <ProfileAvatar deviceId={deviceId} />

      <TouchableOpacity
        style={[styles.iconBtn, open && styles.iconBtnActive]}
        onPress={() => setOpen((prev) => !prev)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="More options"
      >
        <Text style={styles.moreIcon}>⋮</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={[styles.menuCard, { width: MENU_WIDTH }]} onPress={() => {}}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => go(onAccount, '/account')}
              activeOpacity={0.75}
            >
              <Text style={styles.menuItemText}>Account</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => go(onScheduled, '/scheduled')}
              activeOpacity={0.75}
            >
              <Text style={styles.menuItemText}>Scheduled</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => go(onNewGroup, '/contact?mode=new-group')}
              activeOpacity={0.75}
            >
              <Text style={styles.menuItemText}>New group</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuItem, styles.menuItemLast]}
              onPress={() => go(onSettings, '/settings')}
              activeOpacity={0.75}
            >
              <Text style={styles.menuItemText}>Settings</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  avatarCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    fontSize: 16,
    color: '#e9edef',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
  },
  moreIcon: {
    fontSize: 18,
    lineHeight: 20,
    fontWeight: '700',
    color: '#e9edef',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.55)',
    alignItems: 'flex-end',
    paddingTop: 56,
    paddingHorizontal: 14,
  },
  menuCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingVertical: 4,
    overflow: 'hidden',
  },
  menuItem: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
})

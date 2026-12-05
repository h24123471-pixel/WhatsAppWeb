import { useRef, useState, type ComponentRef } from 'react'
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { MoreVertical, User } from 'lucide-react-native'
import { useDeviceAvatar } from '../../hooks/use-device-avatar'
import { useDevices } from '../../hooks/use-devices'

const MENU_WIDTH = 140
const MENU_SAFE_MARGIN = 10

export type ProfileMenuRoute =
  | '/account'
  | '/scheduled'
  | '/contact?mode=new-group'
  | '/settings'

function clampNumber(value: number, min: number, max: number): number {
  if (max <= min) return min
  return Math.max(min, Math.min(value, max))
}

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
        <User size={18} color="#e9edef" strokeWidth={2} />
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
  const { width: winWidth, height: winHeight } = useWindowDimensions()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<ComponentRef<typeof View>>(null)
  const triggerRef = useRef<ComponentRef<typeof View>>(null)
  const [rootOrigin, setRootOrigin] = useState({ x: 0, y: 0 })
  const [anchor, setAnchor] = useState({ x: 180, y: 52, width: 34, height: 34 })
  const [menuSize, setMenuSize] = useState({ width: MENU_WIDTH, height: 184 })

  const handleToggle = () => {
    if (open) {
      setOpen(false)
      return
    }

    const rootNode = rootRef.current as unknown as {
      measureInWindow?: (
        cb: (x: number, y: number, width: number, height: number) => void,
      ) => void
    } | null

    const triggerNode = triggerRef.current as unknown as {
      measureInWindow?: (
        cb: (x: number, y: number, width: number, height: number) => void,
      ) => void
    } | null

    if (rootNode?.measureInWindow) {
      rootNode.measureInWindow((rx: number, ry: number) => {
        setRootOrigin({ x: rx, y: ry })
      })
    }

    if (!triggerNode?.measureInWindow) {
      setOpen(true)
      return
    }

    triggerNode.measureInWindow((x: number, y: number, width: number, height: number) => {
      if (width > 0 || height > 0) {
        setAnchor({ x, y, width, height })
      }
      setOpen(true)
    })
  }

  const go = (customHandler: (() => void) | undefined, fallbackRoute: ProfileMenuRoute) => {
    setOpen(false)
    if (customHandler) {
      customHandler()
    } else {
      onNavigate?.(fallbackRoute)
    }
  }

  const effectiveWidth = Math.min(MENU_WIDTH, Math.max(116, winWidth - MENU_SAFE_MARGIN * 2))

  // Weka menu chini ya nukta 3 na ijiseti ndani ya mipaka ya skrini
  const desiredWinLeft = anchor.x + anchor.width - effectiveWidth
  const winLeft = clampNumber(
    desiredWinLeft,
    MENU_SAFE_MARGIN,
    Math.max(MENU_SAFE_MARGIN, winWidth - effectiveWidth - MENU_SAFE_MARGIN),
  )

  const belowWinTop = anchor.y + anchor.height + 4
  const aboveWinTop = anchor.y - menuSize.height - 4
  const maxWinBottom = winHeight - MENU_SAFE_MARGIN
  const desiredWinTop =
    belowWinTop + menuSize.height <= maxWinBottom
      ? belowWinTop
      : aboveWinTop >= MENU_SAFE_MARGIN
        ? aboveWinTop
        : belowWinTop

  const winTop = clampNumber(
    desiredWinTop,
    MENU_SAFE_MARGIN,
    Math.max(MENU_SAFE_MARGIN, maxWinBottom - Math.min(menuSize.height, maxWinBottom - MENU_SAFE_MARGIN)),
  )

  return (
    <View
      ref={rootRef}
      collapsable={false}
      style={[styles.container, open && styles.containerOpen, style]}
    >
      <ProfileAvatar deviceId={deviceId} />

      <View ref={triggerRef} collapsable={false}>
        <TouchableOpacity
          style={[styles.iconBtn, open && styles.iconBtnActive]}
          onPress={handleToggle}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="More options"
        >
          <MoreVertical size={18} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>
      </View>

      {open ? (
        <View
          style={[
            styles.overlayCover,
            {
              width: winWidth,
              height: winHeight,
              left: -rootOrigin.x,
              top: -rootOrigin.y,
            },
          ]}
          pointerEvents="box-none"
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View
            renderToHardwareTextureAndroid
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout
              if (width > 0 && height > 0) {
                setMenuSize((prev) =>
                  prev.width === width && prev.height === height ? prev : { width, height },
                )
              }
            }}
            style={[
              styles.menuCard,
              {
                width: effectiveWidth,
                left: winLeft,
                top: winTop,
              },
            ]}
          >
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
          </View>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    zIndex: 50,
    elevation: 16,
  },
  containerOpen: {
    zIndex: 999,
    elevation: 30,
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
  overlayCover: {
    position: 'absolute',
    zIndex: 999,
    elevation: 28,
  },
  menuCard: {
    position: 'absolute',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingVertical: 4,
    overflow: 'hidden',
    zIndex: 1000,
    elevation: 32,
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

import { useRef, useState, type ComponentRef } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { archiveChat, pinChat, setDisappearing, type ChatInfo } from '../../api/chat'
import { toApiError } from '../../lib/api-error'

const MENU_WIDTH = 216
const MENU_SAFE_MARGIN = 10

const DISAPPEARING_OPTIONS: { label: string; seconds: number }[] = [
  { label: 'Off', seconds: 0 },
  { label: '24 hours', seconds: 86_400 },
  { label: '7 days', seconds: 604_800 },
  { label: '90 days', seconds: 7_776_000 },
]

function clampNumber(value: number, min: number, max: number): number {
  if (max <= min) return min
  return Math.max(min, Math.min(value, max))
}

export function ChatControls({
  chat,
  onFeedback,
}: {
  chat: ChatInfo
  onFeedback?: (message: string, variant: 'success' | 'error') => void
}) {
  const { width: winWidth, height: winHeight } = useWindowDimensions()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<ComponentRef<typeof View>>(null)
  const [anchor, setAnchor] = useState({ x: 320, y: 48, width: 36, height: 36 })
  const [menuSize, setMenuSize] = useState({ width: MENU_WIDTH, height: 340 })
  const queryClient = useQueryClient()

  const handleToggle = () => {
    if (open) {
      setOpen(false)
      return
    }

    const node = triggerRef.current as unknown as {
      measureInWindow?: (
        cb: (x: number, y: number, width: number, height: number) => void,
      ) => void
    } | null

    if (!node?.measureInWindow) {
      setOpen(true)
      return
    }

    node.measureInWindow((x: number, y: number, width: number, height: number) => {
      if (width > 0 || height > 0) {
        setAnchor({ x, y, width, height })
      }
      setOpen(true)
    })
  }

  const run = async (label: string, action: () => Promise<unknown>) => {
    setOpen(false)
    try {
      await action()
      onFeedback?.(label, 'success')
      void queryClient.invalidateQueries({ queryKey: ['chats'] })
    } catch (error) {
      onFeedback?.(toApiError(error).message, 'error')
    }
  }

  const effectiveWidth = Math.min(MENU_WIDTH, Math.max(150, winWidth - MENU_SAFE_MARGIN * 2))
  const desiredLeft = anchor.x + anchor.width - effectiveWidth
  const left = clampNumber(
    desiredLeft,
    MENU_SAFE_MARGIN,
    Math.max(MENU_SAFE_MARGIN, winWidth - effectiveWidth - MENU_SAFE_MARGIN),
  )

  const belowTop = anchor.y + anchor.height + 4
  const aboveTop = anchor.y - menuSize.height - 4
  const maxBottom = winHeight - MENU_SAFE_MARGIN
  const desiredTop =
    belowTop + menuSize.height <= maxBottom
      ? belowTop
      : aboveTop >= MENU_SAFE_MARGIN
        ? aboveTop
        : belowTop

  const maxMenuHeight = Math.max(160, maxBottom - MENU_SAFE_MARGIN)
  const top = clampNumber(
    desiredTop,
    MENU_SAFE_MARGIN,
    Math.max(MENU_SAFE_MARGIN, maxBottom - Math.min(menuSize.height, maxMenuHeight)),
  )

  return (
    <View>
      <View ref={triggerRef} collapsable={false}>
        <TouchableOpacity
          style={[styles.trigger, open && styles.triggerActive]}
          onPress={handleToggle}
          accessibilityLabel="Chat actions"
          activeOpacity={0.75}
        >
          <Text style={styles.triggerText}>⋮</Text>
        </TouchableOpacity>
      </View>

      {open ? (
        <View style={styles.overlayRoot} pointerEvents="box-none">
          <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />

          <View
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout
              if (width > 0 && height > 0) {
                setMenuSize((prev) =>
                  prev.width === width && prev.height === height ? prev : { width, height },
                )
              }
            }}
            style={[
              styles.menu,
              {
                width: effectiveWidth,
                maxHeight: maxMenuHeight,
                left,
                top,
              },
            ]}
          >
            <ScrollView
              style={{ maxHeight: maxMenuHeight }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => run('Chat pinned', () => pinChat(chat.jid, true))}
                activeOpacity={0.7}
              >
                <Text style={styles.itemIcon}>📌</Text>
                <Text style={styles.itemText}>Pin</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => run('Chat unpinned', () => pinChat(chat.jid, false))}
                activeOpacity={0.7}
              >
                <Text style={styles.itemIcon}>📍</Text>
                <Text style={styles.itemText}>Unpin</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuItem}
                onPress={() =>
                  run(chat.archived ? 'Chat unarchived' : 'Chat archived', () =>
                    archiveChat(chat.jid, !chat.archived),
                  )
                }
                activeOpacity={0.7}
              >
                <Text style={styles.itemIcon}>🗄️</Text>
                <Text style={styles.itemText}>{chat.archived ? 'Unarchive' : 'Archive'}</Text>
              </TouchableOpacity>

              <View style={styles.separator} />

              <View style={styles.sectionHeader}>
                <Text style={styles.itemIcon}>⏱️</Text>
                <Text style={styles.sectionLabel}>Disappearing</Text>
              </View>

              {DISAPPEARING_OPTIONS.map((option) => (
                <TouchableOpacity
                  key={option.seconds}
                  style={styles.menuItem}
                  onPress={() =>
                    run(`Disappearing set: ${option.label}`, () =>
                      setDisappearing(chat.jid, option.seconds),
                    )
                  }
                  activeOpacity={0.7}
                >
                  <Text style={styles.optionText}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  trigger: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  triggerActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
  },
  triggerText: {
    fontSize: 20,
    lineHeight: 22,
    color: '#aebac1',
  },
  overlayRoot: {
    position: 'fixed' as never,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 45,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11, 20, 26, 0.35)',
  },
  menu: {
    position: 'absolute',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 6,
    overflow: 'hidden',
    elevation: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  itemIcon: {
    fontSize: 15,
  },
  itemText: {
    fontSize: 14,
    color: '#e9edef',
  },
  separator: {
    height: 1,
    backgroundColor: '#222e35',
    marginVertical: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8696a0',
  },
  optionText: {
    fontSize: 14,
    color: '#25d366',
    paddingLeft: 24,
  },
})

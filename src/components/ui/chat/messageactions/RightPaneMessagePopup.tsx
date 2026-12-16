import { useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import {
  CheckCheck,
  CornerUpLeft,
  CornerUpRight,
  Pencil,
  Plus,
  Smile,
  Star,
  Trash2,
  Volume2,
} from 'lucide-react-native'
import {
  ACTION_MENU_TEXT,
  clampNumber,
  POPUP_DEFAULT_WIDTH,
  POPUP_SAFE_MARGIN,
  QUICK_EMOJIS,
  type ActiveMessagePopupState,
  type MessageActionKind,
  type PanePopupBounds,
} from '../../../../features/chat/message-actions.helpers'

export function RightPaneMessagePopup({
  popup,
  bounds,
  onClose,
  onQuickReact,
  onSelectAction,
}: {
  popup: ActiveMessagePopupState | null
  bounds: PanePopupBounds
  onClose: () => void
  onQuickReact: (messageId: string, emoji: string) => void
  onSelectAction: (action: MessageActionKind, id: string, isDeleted?: boolean) => void
}) {
  const [measured, setMeasured] = useState({
    width: POPUP_DEFAULT_WIDTH,
    height: 430,
  })

  if (!popup) return null

  const paneW = bounds.width > 0 ? bounds.width : 320
  const paneH = bounds.height > 0 ? bounds.height : 500
  const composerH = bounds.composerHeight > 0 ? bounds.composerHeight : 64

  const maxPopupWidth = Math.max(190, paneW - POPUP_SAFE_MARGIN * 2)
  const popupWidth = Math.min(POPUP_DEFAULT_WIDTH, maxPopupWidth)

  const minTop = POPUP_SAFE_MARGIN
  const maxBottom = Math.max(minTop + 140, paneH - composerH - POPUP_SAFE_MARGIN)
  const maxAvailableHeight = Math.max(140, maxBottom - minTop)
  const effectiveHeight = Math.min(measured.height, maxAvailableHeight)

  const desiredLeft = popup.anchorX - popupWidth + 24
  const left = clampNumber(
    desiredLeft,
    POPUP_SAFE_MARGIN,
    Math.max(POPUP_SAFE_MARGIN, paneW - popupWidth - POPUP_SAFE_MARGIN),
  )

  const belowTop = popup.anchorY + popup.anchorHeight + 6
  const aboveTop = popup.anchorY - effectiveHeight - 6
  const fitsBelow = belowTop + effectiveHeight <= maxBottom
  const desiredTop = fitsBelow
    ? belowTop
    : aboveTop >= minTop
      ? aboveTop
      : belowTop

  const top = clampNumber(
    desiredTop,
    minTop,
    Math.max(minTop, maxBottom - effectiveHeight),
  )

  const pickAction = (action: MessageActionKind) => {
    onClose()
    onSelectAction(action, popup.messageId, popup.isDeleted)
  }

  const pickEmoji = (emoji: string) => {
    onClose()
    onQuickReact(popup.messageId, emoji)
  }

  return (
    <View style={styles.paneOverlayRoot} pointerEvents="box-none">
      <Pressable style={styles.paneBackdrop} onPress={onClose} />

      <View
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout
          if (width > 0 && height > 0) {
            setMeasured((prev) =>
              prev.width === width && prev.height === height ? prev : { width, height },
            )
          }
        }}
        style={[
          styles.sheetCard,
          {
            width: popupWidth,
            maxHeight: maxAvailableHeight,
            left,
            top,
          },
        ]}
      >
        <ScrollView
          style={[styles.sheetScroll, { maxHeight: maxAvailableHeight }]}
          contentContainerStyle={styles.sheetContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {!popup.isDeleted ? (
            <>
              <View style={styles.quickEmojiRow}>
                {QUICK_EMOJIS.map((emoji) => (
                  <TouchableOpacity
                    key={emoji}
                    style={styles.quickEmojiBtn}
                    onPress={() => pickEmoji(emoji)}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.quickEmojiText}>{emoji}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.moreEmojiBtn}
                  onPress={() => pickAction('react')}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel="More reactions"
                >
                  <Plus size={15} color="#e9edef" strokeWidth={2.4} />
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => pickAction('reply')}
                activeOpacity={0.75}
              >
                <View style={styles.actionIconSlot}>
                  <CornerUpLeft size={16} color="#25d366" strokeWidth={2} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  Reply
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => pickAction('react')}
                activeOpacity={0.75}
              >
                <View style={styles.actionIconSlot}>
                  <Smile size={16} color="#25d366" strokeWidth={2} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  React
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => pickAction('update')}
                activeOpacity={0.75}
              >
                <View style={styles.actionIconSlot}>
                  <Pencil size={15.5} color="#8696a0" strokeWidth={2} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  Edit text
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => pickAction('forward')}
                activeOpacity={0.75}
              >
                <View style={styles.actionIconSlot}>
                  <CornerUpRight size={16} color="#8696a0" strokeWidth={2} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  Forward
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => pickAction('star')}
                activeOpacity={0.75}
              >
                <View style={styles.actionIconSlot}>
                  <Star size={16} color="#8696a0" strokeWidth={2} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  Star / Unstar
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => pickAction('read')}
                activeOpacity={0.75}
              >
                <View style={styles.actionIconSlot}>
                  <CheckCheck size={16} color="#25d366" strokeWidth={2} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  Mark as read
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionRow}
                onPress={() => pickAction('played')}
                activeOpacity={0.75}
              >
                <View style={styles.actionIconSlot}>
                  <Volume2 size={16} color="#8696a0" strokeWidth={2} />
                </View>
                <Text style={styles.actionLabel} numberOfLines={1}>
                  Mark audio played
                </Text>
              </TouchableOpacity>

              <View style={styles.divider} />
            </>
          ) : null}

          <TouchableOpacity
            style={styles.actionRow}
            onPress={() => pickAction('delete for me')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconSlot}>
              <Trash2 size={16} color="#f15c6d" strokeWidth={2} />
            </View>
            <Text style={[styles.actionLabel, styles.dangerText]} numberOfLines={1}>
              Delete for me
            </Text>
          </TouchableOpacity>

          {!popup.isDeleted && popup.canDeleteForAll ? (
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => pickAction('delete for all')}
              activeOpacity={0.75}
            >
              <View style={styles.actionIconSlot}>
                <Trash2 size={16} color="#f15c6d" strokeWidth={2} />
              </View>
              <Text style={[styles.actionLabel, styles.dangerText]} numberOfLines={1}>
                Delete for all
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  paneOverlayRoot: {
    ...StyleSheet.absoluteFill,
    zIndex: 30,
  },
  paneBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(11, 20, 26, 0.35)',
  },
  sheetCard: {
    position: 'absolute',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    overflow: 'hidden',
    elevation: 10,
  },
  sheetScroll: {
    flexGrow: 0,
  },
  sheetContent: {
    paddingVertical: 8,
  },
  quickEmojiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingBottom: 6,
    gap: 2,
  },
  quickEmojiBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202c33',
  },
  quickEmojiText: {
    fontSize: 14.5,
  },
  moreEmojiBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a3942',
  },
  divider: {
    height: 1,
    backgroundColor: '#222e35',
    marginVertical: 4,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  actionIconSlot: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    flex: 1,
    fontSize: ACTION_MENU_TEXT - 1,
    fontWeight: '500',
    color: '#e9edef',
  },
  dangerText: {
    color: '#f15c6d',
  },
})

import { useRef, useState, type ComponentRef, type Dispatch, type RefObject, type SetStateAction } from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import {
  CheckCheck,
  ChevronDown,
  CornerUpLeft,
  CornerUpRight,
  Pencil,
  Plus,
  Smile,
  Star,
  Trash2,
  Volume2,
  X,
} from 'lucide-react-native'
import {
  deleteRequest,
  forwardRequest,
  playedRequest,
  reactRequest,
  readRequest,
  revokeRequest,
  starRequest,
  unstarRequest,
  updateRequest,
} from '../../api/message'
import { exec } from '../../api/request'
import { useActionMutation } from '../../hooks/use-action-mutation'

// ============================================================================
// UKUBWA WA MAANDISHI (FONT SIZE SCALE) — Badilisha namba hizi unavyotaka
// ============================================================================
export const ACTION_MENU_TEXT = 17
export const BUBBLE_BODY_TEXT = 16
export const DELETED_MESSAGE_TEXT = 15

const POPUP_SAFE_MARGIN = 10
const POPUP_DEFAULT_WIDTH = 256

export type MessageActionKind =
  | 'reply'
  | 'react'
  | 'update'
  | 'forward'
  | 'star'
  | 'read'
  | 'played'
  | 'delete'

export interface LocalMessagePatch {
  emojis?: string[]
  starred?: boolean
  editedText?: string
  deleted?: boolean
}

export interface ActiveMessagePopupState {
  messageId: string
  isDeleted: boolean
  anchorX: number
  anchorY: number
  anchorHeight: number
}

export interface PanePopupBounds {
  width: number
  height: number
  composerHeight: number
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏']
const PICKER_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '👏', '🎉', '💯']

function clampNumber(value: number, min: number, max: number): number {
  if (max <= min) return min
  return Math.max(min, Math.min(value, max))
}

export function isServerMessageDeleted(message: {
  content?: string
  is_revoked?: boolean
  is_deleted?: boolean
  revoked?: boolean
  deleted?: boolean
  status?: string
}): boolean {
  const contentLower = (message.content || '').trim().toLowerCase()
  return Boolean(
    message.is_revoked ||
      message.is_deleted ||
      message.revoked ||
      message.deleted ||
      message.status === 'revoked' ||
      message.status === 'deleted' ||
      contentLower === 'this message was deleted',
  )
}

export function extractDeletedMessageIdsFromEvent(event: unknown): string[] {
  if (!event || typeof event !== 'object') return []
  const ev = event as {
    code?: string
    event?: string
    type?: string
    message?: string
    result?: Record<string, unknown> | null
    data?: Record<string, unknown> | null
  }

  const combined =
    `${ev.code || ''} ${ev.event || ''} ${ev.type || ''} ${ev.message || ''}`.toLowerCase()
  const isDeleteEvent =
    combined.includes('revoke') ||
    combined.includes('delete') ||
    combined.includes('deleted') ||
    combined.includes('unsend')

  if (!isDeleteEvent) return []

  const payload = (ev.result || ev.data || ev) as Record<string, unknown>
  const candidates = [
    payload.message_id,
    payload.messageId,
    payload.id,
    payload.target_message_id,
    payload.revoked_id,
  ]

  return candidates.filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
}

export function MessageBubbleDropdown({
  messageId,
  isDeleted,
  paneRef,
  onOpenPopup,
}: {
  messageId: string
  isDeleted: boolean
  paneRef: RefObject<ComponentRef<typeof View> | null>
  onOpenPopup: (state: ActiveMessagePopupState) => void
}) {
  const triggerRef = useRef<ComponentRef<typeof View>>(null)

  const handlePress = () => {
    const triggerNode = triggerRef.current as unknown as {
      measureLayout?: (
        relativeToNativeNode: unknown,
        onSuccess: (x: number, y: number, width: number, height: number) => void,
        onFail: () => void,
      ) => void
    } | null

    if (!triggerNode?.measureLayout || !paneRef.current) {
      onOpenPopup({
        messageId,
        isDeleted,
        anchorX: 120,
        anchorY: 140,
        anchorHeight: 24,
      })
      return
    }

    triggerNode.measureLayout(
      paneRef.current,
      (x: number, y: number, _w: number, h: number) => {
        onOpenPopup({
          messageId,
          isDeleted,
          anchorX: x,
          anchorY: y,
          anchorHeight: h,
        })
      },
      () => {
        onOpenPopup({
          messageId,
          isDeleted,
          anchorX: 120,
          anchorY: 140,
          anchorHeight: 24,
        })
      },
    )
  }

  return (
    <View ref={triggerRef} style={styles.triggerWrap} collapsable={false}>
      <TouchableOpacity
        style={styles.triggerBtn}
        onPress={handlePress}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="Message options"
      >
        <ChevronDown size={15} color="#8696a0" strokeWidth={2} />
      </TouchableOpacity>
    </View>
  )
}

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
    height: 390,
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
            onPress={() => pickAction('delete')}
            activeOpacity={0.75}
          >
            <View style={styles.actionIconSlot}>
              <Trash2 size={16} color="#f15c6d" strokeWidth={2} />
            </View>
            <Text style={[styles.actionLabel, styles.dangerText]} numberOfLines={1}>
              Delete
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </View>
  )
}

export function BubbleEditForm({
  initialText,
  onSave,
  onCancel,
}: {
  initialText: string
  onSave: (newText: string) => void
  onCancel: () => void
}) {
  const [editValue, setEditValue] = useState(initialText)

  const handleSave = () => {
    const trimmed = editValue.trim()
    if (!trimmed) return
    onSave(trimmed)
  }

  return (
    <View style={styles.editBox}>
      <TextInput
        style={styles.editInput}
        multiline
        value={editValue}
        onChangeText={setEditValue}
        placeholder="Edit message..."
        placeholderTextColor="#8696a0"
      />
      <View style={styles.editActions}>
        <TouchableOpacity style={styles.cancelEditBtn} onPress={onCancel} activeOpacity={0.75}>
          <Text style={styles.cancelEditText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.saveEditBtn} onPress={handleSave} activeOpacity={0.8}>
          <Text style={styles.saveEditText}>Save</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
}

function QuickEmojiModal({
  messageId,
  onSendEmoji,
  onClose,
}: {
  messageId: string | null
  onSendEmoji: (messageId: string, emoji: string) => void
  onClose: () => void
}) {
  const [emoji, setEmoji] = useState('🔥')

  if (!messageId) return null

  const apply = (val: string) => {
    const clean = val.trim()
    if (!clean) return
    onSendEmoji(messageId, clean)
    onClose()
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.dialogBackdrop} onPress={onClose}>
        <Pressable style={styles.dialogCard} onPress={() => {}}>
          <View style={styles.dialogHeader}>
            <Text style={styles.dialogTitle}>React</Text>
            <TouchableOpacity
              style={styles.dialogCloseBtn}
              onPress={onClose}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={16} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.emojiGrid}>
            {PICKER_EMOJIS.map((item) => (
              <TouchableOpacity
                key={item}
                style={styles.emojiChip}
                onPress={() => apply(item)}
                activeOpacity={0.75}
              >
                <Text style={styles.emojiChipText}>{item}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.dialogRow}>
            <TextInput
              style={styles.dialogInputFlex}
              value={emoji}
              onChangeText={setEmoji}
              placeholder="Emoji"
              placeholderTextColor="#8696a0"
              returnKeyType="send"
              onSubmitEditing={() => apply(emoji)}
            />
            <TouchableOpacity
              style={styles.dialogPrimaryBtn}
              onPress={() => apply(emoji)}
              activeOpacity={0.8}
            >
              <Text style={styles.dialogPrimaryBtnText}>Add</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function ForwardModal({
  messageId,
  onForward,
  onClose,
}: {
  messageId: string | null
  onForward: (messageId: string, phone: string) => void
  onClose: () => void
}) {
  const [phone, setPhone] = useState('')

  if (!messageId) return null

  const submitForward = () => {
    const trimmed = phone.trim()
    if (!trimmed) return
    onForward(messageId, trimmed)
    setPhone('')
    onClose()
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.dialogBackdrop} onPress={onClose}>
        <Pressable style={styles.dialogCard} onPress={() => {}}>
          <View style={styles.dialogHeader}>
            <Text style={styles.dialogTitle}>Forward</Text>
            <TouchableOpacity
              style={styles.dialogCloseBtn}
              onPress={onClose}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={16} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.dialogStack}>
            <TextInput
              style={styles.dialogInputFull}
              value={phone}
              onChangeText={setPhone}
              placeholder="Phone or JID (e.g. 2557...)"
              placeholderTextColor="#8696a0"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={submitForward}
            />
            <TouchableOpacity
              style={styles.dialogPrimaryBtn}
              onPress={submitForward}
              activeOpacity={0.8}
            >
              <Text style={styles.dialogPrimaryBtnText}>Forward</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function DeleteConfirmModal({
  target,
  onDeleteForMe,
  onDeleteForEveryone,
  onClose,
}: {
  target: { messageId: string; isDeleted: boolean } | null
  onDeleteForMe: (messageId: string) => void
  onDeleteForEveryone: (messageId: string) => void
  onClose: () => void
}) {
  if (!target) return null

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.dialogBackdrop} onPress={onClose}>
        <Pressable style={styles.deletePromptCard} onPress={() => {}}>
          <Text style={styles.deletePromptTitle}>Delete message?</Text>

          <View style={styles.deletePromptActions}>
            <TouchableOpacity
              style={styles.deletePromptBtn}
              onPress={onClose}
              activeOpacity={0.75}
            >
              <Text style={styles.deletePromptCancelText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deletePromptBtn}
              onPress={() => {
                const id = target.messageId
                onClose()
                onDeleteForMe(id)
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.deletePromptActionText}>Delete for me</Text>
            </TouchableOpacity>

            {!target.isDeleted ? (
              <TouchableOpacity
                style={styles.deletePromptBtn}
                onPress={() => {
                  const id = target.messageId
                  onClose()
                  onDeleteForEveryone(id)
                }}
                activeOpacity={0.75}
              >
                <Text style={styles.deletePromptActionText}>Delete for everyone</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

export function useMessageActions({
  chatJid,
  deviceId,
  patches,
  setPatches,
  setEditingMessageId,
  onReplyMessage,
}: {
  chatJid: string
  deviceId: string
  patches: Record<string, LocalMessagePatch>
  setPatches: Dispatch<SetStateAction<Record<string, LocalMessagePatch>>>
  setEditingMessageId: Dispatch<SetStateAction<string | null>>
  onReplyMessage?: (messageId: string) => void
}) {
  const queryClient = useQueryClient()
  const [customReactMessageId, setCustomReactMessageId] = useState<string | null>(null)
  const [forwardMessageId, setForwardMessageId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{
    messageId: string
    isDeleted: boolean
  } | null>(null)

  const invalidateChatMessages = () => {
    void queryClient.invalidateQueries({
      queryKey: ['chat-messages', deviceId, chatJid],
    })
  }

  const reactMutation = useActionMutation(
    ({ messageId, emoji }: { messageId: string; emoji: string }) =>
      exec(reactRequest(messageId, { phone: chatJid, emoji })),
    {
      successMessage: 'Reaction sent',
      onSuccess: invalidateChatMessages,
    },
  )

  const editMutation = useActionMutation(
    ({ messageId, text }: { messageId: string; text: string }) =>
      exec(updateRequest(messageId, { phone: chatJid, message: text })),
    {
      successMessage: 'Message updated',
      onSuccess: invalidateChatMessages,
    },
  )

  const starMutation = useActionMutation(
    ({ messageId, starred }: { messageId: string; starred: boolean }) =>
      exec(
        starred
          ? starRequest(messageId, { phone: chatJid })
          : unstarRequest(messageId, { phone: chatJid }),
      ),
    {
      successMessage: 'Updated star',
      onSuccess: invalidateChatMessages,
    },
  )

  const readMutation = useActionMutation(
    (messageId: string) => exec(readRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Marked as read',
      onSuccess: invalidateChatMessages,
    },
  )

  const playedMutation = useActionMutation(
    (messageId: string) => exec(playedRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Marked audio played',
      onSuccess: invalidateChatMessages,
    },
  )

  const revokeMutation = useActionMutation(
    (messageId: string) => exec(revokeRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Message deleted for everyone',
      onSuccess: invalidateChatMessages,
    },
  )

  const deleteMutation = useActionMutation(
    (messageId: string) => exec(deleteRequest(messageId, { phone: chatJid })),
    {
      successMessage: 'Message deleted for me',
      onSuccess: invalidateChatMessages,
    },
  )

  const forwardMutation = useActionMutation(
    ({ messageId, phone }: { messageId: string; phone: string }) =>
      exec(forwardRequest(messageId, { phone })),
    {
      successMessage: 'Message forwarded',
      onSuccess: invalidateChatMessages,
    },
  )

  const handleQuickReact = (messageId: string, emoji: string) => {
    setPatches((prev) => {
      const existingEmojis = prev[messageId]?.emojis ?? []
      const nextEmojis = existingEmojis.includes(emoji)
        ? existingEmojis
        : [...existingEmojis, emoji]
      return {
        ...prev,
        [messageId]: { ...(prev[messageId] ?? {}), emojis: nextEmojis },
      }
    })
    reactMutation.mutate({ messageId, emoji })
  }

  const handleSaveEdit = (messageId: string, newText: string) => {
    setPatches((prev) => ({
      ...prev,
      [messageId]: { ...(prev[messageId] ?? {}), editedText: newText },
    }))
    setEditingMessageId(null)
    editMutation.mutate({ messageId, text: newText })
  }

  const handleDeleteForMe = (messageId: string) => {
    setPatches((prev) => ({
      ...prev,
      [messageId]: { ...(prev[messageId] ?? {}), deleted: true },
    }))
    deleteMutation.mutate(messageId)
  }

  const handleDeleteForEveryone = (messageId: string) => {
    setPatches((prev) => ({
      ...prev,
      [messageId]: { ...(prev[messageId] ?? {}), deleted: true },
    }))
    revokeMutation.mutate(messageId)
  }

  const handleSelectAction = (
    action: MessageActionKind,
    messageId: string,
    isDeleted = false,
  ) => {
    if (action === 'reply') {
      onReplyMessage?.(messageId)
      return
    }
    if (action === 'react') {
      setCustomReactMessageId(messageId)
      return
    }
    if (action === 'update') {
      setEditingMessageId(messageId)
      return
    }
    if (action === 'forward') {
      setForwardMessageId(messageId)
      return
    }
    if (action === 'star') {
      const nextStarred = !Boolean(patches[messageId]?.starred)
      setPatches((prev) => ({
        ...prev,
        [messageId]: { ...(prev[messageId] ?? {}), starred: nextStarred },
      }))
      starMutation.mutate({ messageId, starred: nextStarred })
      return
    }
    if (action === 'read') {
      readMutation.mutate(messageId)
      return
    }
    if (action === 'played') {
      playedMutation.mutate(messageId)
      return
    }
    if (action === 'delete') {
      setDeleteTarget({ messageId, isDeleted })
    }
  }

  const actionModals = (
    <>
      <QuickEmojiModal
        messageId={customReactMessageId}
        onSendEmoji={handleQuickReact}
        onClose={() => setCustomReactMessageId(null)}
      />
      <ForwardModal
        messageId={forwardMessageId}
        onForward={(messageId, phone) => forwardMutation.mutate({ messageId, phone })}
        onClose={() => setForwardMessageId(null)}
      />
      <DeleteConfirmModal
        target={deleteTarget}
        onDeleteForMe={handleDeleteForMe}
        onDeleteForEveryone={handleDeleteForEveryone}
        onClose={() => setDeleteTarget(null)}
      />
    </>
  )

  return {
    handleQuickReact,
    handleSaveEdit,
    handleSelectAction,
    actionModals,
  }
}

const styles = StyleSheet.create({
  triggerWrap: {
    alignSelf: 'center',
  },
  triggerBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  editBox: {
    marginTop: 6,
    gap: 8,
  },
  editInput: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#0b141a',
    color: '#e9edef',
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: BUBBLE_BODY_TEXT,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelEditBtn: {
    borderRadius: 999,
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  cancelEditText: {
    fontSize: 13.5,
    color: '#8696a0',
  },
  saveEditBtn: {
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  saveEditText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0b141a',
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.78)',
    justifyContent: 'center',
    padding: 16,
  },
  dialogCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 360,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 12,
  },
  dialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingBottom: 8,
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#25d366',
  },
  dialogCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emojiChip: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiChipText: {
    fontSize: 20,
  },
  dialogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dialogStack: {
    gap: 12,
  },
  dialogInputFlex: {
    flex: 1,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    fontSize: 17,
    color: '#e9edef',
  },
  dialogInputFull: {
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    fontSize: 16,
    color: '#e9edef',
  },
  dialogPrimaryBtn: {
    height: 42,
    borderRadius: 21,
    backgroundColor: '#25d366',
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogPrimaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0b141a',
  },
  deletePromptCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#232d32',
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 16,
    gap: 20,
  },
  deletePromptTitle: {
    fontSize: 20,
    fontWeight: '500',
    color: '#e9edef',
  },
  deletePromptActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    columnGap: 18,
    rowGap: 8,
  },
  deletePromptBtn: {
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  deletePromptCancelText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#25d366',
  },
  deletePromptActionText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#25d366',
  },
})

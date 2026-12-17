import { memo, type ComponentRef } from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Star } from 'lucide-react-native'
import type { MessageInfo } from '../../../../api/chat'
import { FormattedText } from '../../../../features/chat/formatted-text'
import { MessageMedia } from '../../../../features/chat/message-media'
import {
  formatBubbleTime,
  formatSenderLabel,
  senderColorFor,
} from '../../../../features/chat/message-pane-helpers'
import {
  BubbleEditForm,
  DELETED_MESSAGE_TEXT,
  isServerMessageDeleted,
  MessageBubbleDropdown,
  type ActiveMessagePopupState,
  type LocalMessagePatch,
} from '../../../chats/message-actions-sheet'
import { SenderAvatar } from './SenderAvatar'

export const MessageBubble = memo(function MessageBubble({
  message,
  quoted,
  deviceId,
  isGroup,
  isGroupAdmin,
  patch,
  isEditing,
  paneRef,
  onSaveEdit,
  onCancelEdit,
  onOpenPopup,
  onJumpToQuoted,
}: {
  message: MessageInfo
  quoted?: MessageInfo | null
  deviceId: string
  isGroup: boolean
  isGroupAdmin: boolean
  patch?: LocalMessagePatch
  isEditing: boolean
  paneRef: React.RefObject<ComponentRef<typeof View> | null>
  onSaveEdit: (messageId: string, newText: string) => void
  onCancelEdit: () => void
  onOpenPopup: (state: ActiveMessagePopupState) => void
  onJumpToQuoted?: (targetId: string) => void
}) {
  const isDeleted =
    Boolean(patch?.deleted) ||
    Boolean(patch?.deletedForMe) ||
    Boolean(patch?.deletedForAll) ||
    isServerMessageDeleted(message)
  const canDeleteForAll = isGroup
    ? Boolean(message.is_from_me) || isGroupAdmin
    : Boolean(message.is_from_me)
  const hasMedia = !isDeleted && Boolean(message.media_type && message.media_type !== '')
  const showGroupMemberMeta = isGroup && !message.is_from_me
  const senderLabel = formatSenderLabel(message)
  const senderSeed = message.sender_jid || senderLabel
  const nameColor = senderColorFor(senderSeed)
  const timeLabel = formatBubbleTime(message.timestamp)

  const currentText = patch?.editedText !== undefined ? patch.editedText : message.content || ''
  const serverEmojis = (message.reactions ?? []).map((r) => r.emoji).filter(Boolean)
  const allEmojis = patch?.emojis !== undefined ? patch.emojis : serverEmojis
  const hasReactions = !isDeleted && allEmojis.length > 0

  const isLongText =
    currentText.length >= 65 ||
    currentText.includes('\n') ||
    hasMedia ||
    isEditing

  const dynamicMaxWidth = showGroupMemberMeta
    ? isLongText
      ? '90%'
      : '82%'
    : isLongText
      ? '94%'
      : '86%'

  const hasSenderName = !message.is_from_me && isGroup

  const quotedAccentColor = quoted
    ? quoted.is_from_me
      ? '#25d366'
      : senderColorFor(quoted.sender_jid || formatSenderLabel(quoted))
    : '#25d366'

  return (
    <View
      style={[
        styles.msgRow,
        message.is_from_me ? styles.msgRowOutgoing : styles.msgRowIncoming,
        showGroupMemberMeta && styles.msgRowGroupMeta,
      ]}
    >
      {showGroupMemberMeta ? (
        <SenderAvatar
          senderJid={message.sender_jid}
          label={senderLabel}
          deviceId={deviceId}
        />
      ) : null}

      <View style={[styles.bubbleOuterWrap, { maxWidth: dynamicMaxWidth }]}>
        <View
          style={[
            styles.bubble,
            message.is_from_me ? styles.bubbleOutgoing : styles.bubbleIncoming,
          ]}
        >
          <View
            style={[
              styles.bubbleHeaderRow,
              hasSenderName ? styles.bubbleHeaderRowFull : styles.bubbleHeaderRowCompact,
            ]}
          >
            {hasSenderName ? (
              <View style={styles.bubbleSenderWrap}>
                <Text
                  maxFontSizeMultiplier={1.15}
                  style={[styles.senderNameText, { color: nameColor }]}
                  numberOfLines={1}
                >
                  {senderLabel}
                </Text>
              </View>
            ) : null}

            {patch?.starred && !isDeleted ? (
              <Star size={14} color="#25d366" fill="#25d366" strokeWidth={2} />
            ) : null}

            {message.id ? (
              <MessageBubbleDropdown
                messageId={message.id}
                isDeleted={isDeleted}
                canDeleteForAll={canDeleteForAll}
                paneRef={paneRef}
                onOpenPopup={onOpenPopup}
              />
            ) : null}
          </View>

          {!isDeleted && quoted !== undefined ? (
            <TouchableOpacity
              activeOpacity={quoted?.id ? 0.75 : 1}
              disabled={!quoted?.id}
              onPress={() => {
                if (quoted?.id) onJumpToQuoted?.(quoted.id)
              }}
              style={[
                styles.quotedBox,
                message.is_from_me ? styles.quotedBoxOutgoing : styles.quotedBoxIncoming,
                { borderLeftColor: quotedAccentColor },
              ]}
            >
              {quoted ? (
                <>
                  <Text
                    maxFontSizeMultiplier={1.15}
                    style={[styles.quotedAuthor, { color: quotedAccentColor }]}
                    numberOfLines={1}
                  >
                    {quoted.is_from_me ? 'You' : formatSenderLabel(quoted)}
                  </Text>
                  <Text maxFontSizeMultiplier={1.15} style={styles.quotedBody} numberOfLines={2}>
                    {quoted.content || quoted.media_type || 'Message'}
                  </Text>
                </>
              ) : (
                <Text maxFontSizeMultiplier={1.15} style={styles.quotedFallback}>
                  Reply to an earlier message
                </Text>
              )}
            </TouchableOpacity>
          ) : null}

          {isDeleted ? (
            <Text maxFontSizeMultiplier={1.15} style={styles.deletedText}>
              This message was deleted
            </Text>
          ) : isEditing ? (
            <BubbleEditForm
              initialText={currentText}
              onSave={(newText) => onSaveEdit(message.id, newText)}
              onCancel={onCancelEdit}
            />
          ) : (
            <View style={styles.bodyStack}>
              {currentText ? (
                <View style={styles.textWithEditedRow}>
                  <FormattedText text={currentText} />
                  {patch?.editedText !== undefined ? (
                    <Text maxFontSizeMultiplier={1.15} style={styles.editedTag}>
                      (edited)
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {hasMedia ? <MessageMedia message={message} deviceId={deviceId} /> : null}
            </View>
          )}

          {timeLabel ? (
            <Text maxFontSizeMultiplier={1.15} style={styles.bubbleTime}>
              {timeLabel}
            </Text>
          ) : null}
        </View>

        {hasReactions ? (
          <View
            style={[
              styles.reactionsPill,
              message.is_from_me ? styles.reactionsPillOutgoing : styles.reactionsPillIncoming,
            ]}
          >
            {allEmojis.map((emoji) => (
              <Text maxFontSizeMultiplier={1.15} key={emoji} style={styles.reactionEmoji}>
                {emoji}
              </Text>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  )
})

const styles = StyleSheet.create({
  msgRow: {
    flexDirection: 'row',
    width: '100%',
  },
  msgRowOutgoing: {
    justifyContent: 'flex-end',
  },
  msgRowIncoming: {
    justifyContent: 'flex-start',
  },
  msgRowGroupMeta: {
    alignItems: 'flex-start',
    gap: 8,
  },
  bubbleOuterWrap: {
    flexDirection: 'column',
  },
  bubble: {
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingTop: 7,
    paddingBottom: 6,
    gap: 4,
    zIndex: 2,
  },
  bubbleOutgoing: {
    backgroundColor: '#005c4b',
    borderTopRightRadius: 4,
  },
  bubbleIncoming: {
    backgroundColor: '#202c33',
    borderTopLeftRadius: 4,
  },
  bubbleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bubbleHeaderRowFull: {
    justifyContent: 'space-between',
  },
  bubbleHeaderRowCompact: {
    alignSelf: 'flex-end',
  },
  bubbleSenderWrap: {
    flex: 1,
    minWidth: 0,
  },
  senderNameText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  quotedBox: {
    borderLeftWidth: 4,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 6,
    gap: 2,
    marginBottom: 2,
  },
  quotedBoxOutgoing: {
    backgroundColor: 'rgba(11, 20, 26, 0.28)',
  },
  quotedBoxIncoming: {
    backgroundColor: 'rgba(11, 20, 26, 0.42)',
  },
  quotedAuthor: {
    fontSize: 12,
    fontWeight: '700',
  },
  quotedBody: {
    fontSize: 12.5,
    color: '#d1d7db',
  },
  quotedFallback: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#8696a0',
  },
  deletedText: {
    fontSize: DELETED_MESSAGE_TEXT,
    fontStyle: 'italic',
    color: '#8696a0',
  },
  bodyStack: {
    gap: 4,
  },
  textWithEditedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 6,
  },
  editedTag: {
    fontSize: 11.5,
    fontStyle: 'italic',
    color: '#8696a0',
  },
  reactionsPill: {
    marginTop: 0,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  reactionsPillOutgoing: {
    alignSelf: 'flex-end',
    marginRight: 4,
  },
  reactionsPillIncoming: {
    alignSelf: 'flex-start',
    marginLeft: 4,
  },
  reactionEmoji: {
    fontSize: 13.5,
  },
  bubbleTime: {
    alignSelf: 'flex-end',
    fontSize: 10.5,
    color: 'rgba(233, 237, 239, 0.72)',
    marginTop: 2,
  },
})

import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import type { ChatInfo, MessageInfo } from '../../api/chat'
import { ChatControls } from '../../features/chat/chat-controls'
import { dayKey, formatWhatsAppDateDivider } from '../../features/chat/message-pane-helpers'
import { useChatMessagesSync } from '../../hooks/use-chat-messages-sync'
import { useChatScroll } from '../../hooks/use-chat-scroll'
import { AnimatedBubbleEntrance } from '../ui/chat/messagepane/AnimatedBubbleEntrance'
import { MessageBubble } from '../ui/chat/messagepane/MessageBubble'
import { ChatAvatar } from './chat-list-pane'
import {
  RightPaneMessagePopup,
  useMessageActions,
  type ActiveMessagePopupState,
  type PanePopupBounds,
} from './message-actions-sheet'
import { MessageComposer } from './message-composer'

export function ConnectedMessageView({
  chat,
  deviceId,
  onOpenActiveChats,
  hideHeaderBar = false,
}: {
  chat: ChatInfo
  deviceId: string
  onOpenActiveChats?: () => void
  hideHeaderBar?: boolean
}) {
  const messageInputRef = useRef<ComponentRef<typeof TextInput>>(null)
  const paneBodyRef = useRef<ComponentRef<typeof View>>(null)
  const scrollHandlersRef = useRef<{
    markPinnedToBottom: () => void
    scrollToLatestBottom: (animated: boolean) => void
    trackSentOptimisticId: (id: string) => void
  }>({
    markPinnedToBottom: () => {},
    scrollToLatestBottom: () => {},
    trackSentOptimisticId: () => {},
  })

  const [replyTargetId, setReplyTargetId] = useState<string | null>(null)
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [activePopup, setActivePopup] = useState<ActiveMessagePopupState | null>(null)
  const [paneBounds, setPaneBounds] = useState<PanePopupBounds>({
    width: 320,
    height: 500,
    composerHeight: 64,
  })

  const clearReplyTarget = useCallback(() => setReplyTargetId(null), [])
  const cancelEditing = useCallback(() => setEditingMessageId(null), [])
  const closePopup = useCallback(() => setActivePopup(null), [])

  const handleOptimisticMessageSent = useCallback((optimisticId: string) => {
    scrollHandlersRef.current.trackSentOptimisticId(optimisticId)
    scrollHandlersRef.current.markPinnedToBottom()
    scrollHandlersRef.current.scrollToLatestBottom(true)
  }, [])

  const {
    isInitialLoading,
    messages,
    resolvedChat,
    displayTitle,
    isGroup,
    isGroupAdmin,
    patches,
    setPatches,
    newlyArrivedIds,
    draft,
    setDraft,
    scheduleDraft,
    patchSchedule,
    composerReplyTarget,
    sendMutation,
    getReplyTarget,
  } = useChatMessagesSync({
    chat,
    deviceId,
    replyTargetId,
    onClearReplyTarget: clearReplyTarget,
    onOptimisticMessageSent: handleOptimisticMessageSent,
  })

  const {
    listRef,
    scrollToLatestBottom,
    markPinnedToBottom,
    trackSentOptimisticId,
    handleListScroll,
    handleListContentSizeChange,
    handleListLayout,
    handleJumpToQuoted,
  } = useChatScroll({
    chatJid: chat.jid,
    messages,
  })

  scrollHandlersRef.current = {
    markPinnedToBottom,
    scrollToLatestBottom,
    trackSentOptimisticId,
  }

  useEffect(() => {
    setActivePopup(null)
    setReplyTargetId(null)
    setEditingMessageId(null)
  }, [chat.jid])

  const handleReplyMessage = useCallback((messageId: string) => {
    setReplyTargetId(messageId)
    requestAnimationFrame(() => {
      messageInputRef.current?.focus()
    })
  }, [])

  const { handleQuickReact, handleSaveEdit, handleSelectAction, actionModals } =
    useMessageActions({
      chatJid: chat.jid,
      deviceId,
      patches,
      setPatches,
      setEditingMessageId,
      onReplyMessage: handleReplyMessage,
    })

  const renderMessageItem = useCallback(
    ({ item: message, index }: { item: MessageInfo; index: number }) => {
      const showDateSeparator =
        index === 0 || dayKey(message.timestamp) !== dayKey(messages[index - 1].timestamp)
      const dateLabel = formatWhatsAppDateDivider(message.timestamp)
      const isTailMessage = index === messages.length - 1
      const shouldAnimate =
        isTailMessage && Boolean(message.id) && newlyArrivedIds.has(message.id)

      const bubbleNode = (
        <MessageBubble
          message={message}
          quoted={getReplyTarget(message)}
          deviceId={deviceId}
          isGroup={isGroup}
          isGroupAdmin={isGroupAdmin}
          patch={patches[message.id]}
          isEditing={editingMessageId === message.id}
          paneRef={paneBodyRef}
          onSaveEdit={handleSaveEdit}
          onCancelEdit={cancelEditing}
          onOpenPopup={setActivePopup}
          onJumpToQuoted={handleJumpToQuoted}
        />
      )

      return (
        <View style={styles.itemGroup}>
          {showDateSeparator && dateLabel ? (
            <View style={styles.dateDividerPill}>
              <Text maxFontSizeMultiplier={1.15} style={styles.dateDividerText}>
                {dateLabel}
              </Text>
            </View>
          ) : null}

          {shouldAnimate ? (
            <AnimatedBubbleEntrance animateKey={`${message.id}-${message.timestamp}`}>
              {bubbleNode}
            </AnimatedBubbleEntrance>
          ) : (
            bubbleNode
          )}
        </View>
      )
    },
    [
      cancelEditing,
      deviceId,
      editingMessageId,
      getReplyTarget,
      handleJumpToQuoted,
      handleSaveEdit,
      isGroup,
      isGroupAdmin,
      messages,
      newlyArrivedIds,
      patches,
    ],
  )

  return (
    <View style={styles.screenRoot}>
      {!hideHeaderBar ? (
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.headerUser}
            onPress={() => onOpenActiveChats?.()}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Go to active chats"
          >
            <ChatAvatar chat={resolvedChat} deviceId={deviceId} size={34} />
            <Text maxFontSizeMultiplier={1.15} style={styles.headerTitle} numberOfLines={1}>
              {displayTitle}
            </Text>
          </TouchableOpacity>

          <View style={styles.headerActions}>
            <ChatControls chat={resolvedChat} />
          </View>
        </View>
      ) : null}

      <View
        ref={paneBodyRef}
        collapsable={false}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout
          if (width > 0 && height > 0) {
            setPaneBounds((prev) =>
              prev.width === width && prev.height === height
                ? prev
                : { ...prev, width, height },
            )
          }
        }}
        style={styles.bodyCard}
      >
        {isInitialLoading ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="small" color="#25d366" />
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text maxFontSizeMultiplier={1.15} style={styles.emptyText}>
              No messages stored for this chat yet.
            </Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item, idx) => item.id || `${item.timestamp}-${idx}`}
            style={styles.listView}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            onScroll={handleListScroll}
            scrollEventThrottle={16}
            onContentSizeChange={handleListContentSizeChange}
            onScrollToIndexFailed={() => {}}
            onLayout={handleListLayout}
            renderItem={renderMessageItem}
          />
        )}

        <View
          style={styles.composeOverlay}
          onLayout={(e) => {
            const { height } = e.nativeEvent.layout
            if (height > 0) {
              setPaneBounds((prev) =>
                prev.composerHeight === height ? prev : { ...prev, composerHeight: height },
              )
            }
          }}
        >
          <MessageComposer
            draft={draft}
            onDraftChange={setDraft}
            onSendMessage={(trimmed) =>
              sendMutation.mutate({
                message: trimmed,
                repliedId: replyTargetId ?? undefined,
              })
            }
            isSending={sendMutation.isPending}
            scheduleDraft={scheduleDraft}
            onPatchSchedule={patchSchedule}
            replyTarget={composerReplyTarget}
            onCancelReply={clearReplyTarget}
            inputRef={messageInputRef}
          />
        </View>

        <RightPaneMessagePopup
          popup={activePopup}
          bounds={paneBounds}
          onClose={closePopup}
          onQuickReact={handleQuickReact}
          onSelectAction={handleSelectAction}
        />
      </View>

      {actionModals}
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  headerUser: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  headerTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: '#e9edef',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bodyCard: {
    flex: 1,
    backgroundColor: '#0b141a',
    position: 'relative',
  },
  composeOverlay: {
    backgroundColor: 'transparent',
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyText: {
    fontSize: 14,
    color: '#8696a0',
    textAlign: 'center',
  },
  listView: {
    flex: 1,
    minHeight: 0,
  },
  listContent: {
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 14,
    gap: 10,
  },
  itemGroup: {
    gap: 6,
  },
  dateDividerPill: {
    alignSelf: 'center',
    borderRadius: 8,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginVertical: 2,
  },
  dateDividerText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#8696a0',
  },
})

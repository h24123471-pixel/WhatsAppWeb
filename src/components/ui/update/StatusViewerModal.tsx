import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getChatMessages } from '../../../api/chat'
import { sendText } from '../../../api/send'
import { chatMessagesQueryKey } from '../../../features/chat/device-scope'
import { FormattedText } from '../../../features/chat/formatted-text'
import {
  extractSenderJid,
  formatStatusTime,
  isStatusBroadcast,
  sortMessagesChronologically,
  STATUS_BROADCAST_JID,
  STATUS_FETCH_LIMIT,
  STATUS_MESSAGE_FILTERS,
  statusTextBgFor,
  type StatusEntry,
} from '../../../features/update/status-helpers'
import { useActionMutation } from '../../../hooks/use-action-mutation'
import { connectionPlaceholder, trackedQueryFn } from '../../../lib/private-query'
import { useConnection } from '../../../stores/connection'
import { PersonAvatar } from './PersonAvatar'
import { StatusMediaStage } from './StatusMediaStage'

export interface StatusViewerModalProps {
  statusEntries: StatusEntry[]
  initialSenderJid: string
  deviceId: string
  onClose: () => void
  onChangeSender: (senderJid: string) => void
}

export function StatusViewerModal({
  statusEntries,
  initialSenderJid,
  deviceId,
  onClose,
  onChangeSender,
}: StatusViewerModalProps) {
  const queryClient = useQueryClient()
  const connectionId = useConnection((state) => state.connectionId)
  const [senderJid, setSenderJid] = useState(initialSenderJid)
  const [activeIndex, setActiveIndex] = useState(0)
  const [currentProgress, setCurrentProgress] = useState(0)
  const [draft, setDraft] = useState('')

  useEffect(() => {
    setSenderJid(initialSenderJid)
    setActiveIndex(0)
    setCurrentProgress(0)
  }, [initialSenderJid])

  const senderIndex = useMemo(
    () =>
      statusEntries.findIndex(
        (entry) => entry.senderJid.toLowerCase() === senderJid.toLowerCase(),
      ),
    [statusEntries, senderJid],
  )

  const currentEntry =
    senderIndex >= 0
      ? statusEntries[senderIndex]
      : statusEntries.find(
          (entry) => entry.senderJid.toLowerCase() === initialSenderJid.toLowerCase(),
        ) ?? statusEntries[0]

  const broadcastQuery = useQuery({
    queryKey: chatMessagesQueryKey(
      deviceId,
      STATUS_BROADCAST_JID,
      STATUS_MESSAGE_FILTERS,
      connectionId,
    ),
    queryFn: trackedQueryFn(connectionId, () =>
      getChatMessages(
        STATUS_BROADCAST_JID,
        { limit: STATUS_FETCH_LIMIT, offset: 0 },
        deviceId,
      ),
    ),
    enabled: connectionId !== null,
    staleTime: 60_000,
    placeholderData:
      connectionPlaceholder<Awaited<ReturnType<typeof getChatMessages>>>(connectionId),
  })

  const items = useMemo(() => {
    if (!currentEntry) return []
    const allBroadcast = broadcastQuery.data?.data ?? []
    const matched = allBroadcast.filter(
      (msg) => extractSenderJid(msg).toLowerCase() === currentEntry.senderJid.toLowerCase(),
    )
    const source = matched.length > 0 ? matched : currentEntry.messages
    return sortMessagesChronologically(source)
  }, [broadcastQuery.data?.data, currentEntry])

  useEffect(() => {
    if (activeIndex >= items.length && items.length > 0) {
      setActiveIndex(0)
    }
  }, [activeIndex, items.length])

  const currentMessage = items[activeIndex] ?? currentEntry?.messages[0]
  const hasMedia = Boolean(currentMessage?.media_type)

  useEffect(() => {
    setCurrentProgress(hasMedia ? 0 : 100)
  }, [activeIndex, currentMessage?.id, hasMedia])

  const goToSender = useCallback(
    (nextIdx: number, startAtEnd = false) => {
      const target = statusEntries[nextIdx]
      if (!target) return
      setSenderJid(target.senderJid)
      onChangeSender(target.senderJid)
      const targetCount = target.messages.length
      setActiveIndex(startAtEnd && targetCount > 0 ? targetCount - 1 : 0)
      setCurrentProgress(0)
    },
    [onChangeSender, statusEntries],
  )

  const handleNext = useCallback(() => {
    if (activeIndex < items.length - 1) {
      setActiveIndex((prev) => prev + 1)
      setCurrentProgress(0)
      return
    }
    if (senderIndex >= 0 && senderIndex < statusEntries.length - 1) {
      goToSender(senderIndex + 1, false)
    }
  }, [activeIndex, goToSender, items.length, senderIndex, statusEntries.length])

  const handlePrev = useCallback(() => {
    if (activeIndex > 0) {
      setActiveIndex((prev) => prev - 1)
      setCurrentProgress(0)
      return
    }
    if (senderIndex > 0) {
      goToSender(senderIndex - 1, true)
    }
  }, [activeIndex, goToSender, senderIndex])

  const replyTargetJid = currentEntry
    ? isStatusBroadcast(currentEntry.senderJid)
      ? STATUS_BROADCAST_JID
      : currentEntry.senderJid
    : STATUS_BROADCAST_JID

  const sendMutation = useActionMutation(
    (message: string) => sendText({ phone: replyTargetJid, message }),
    {
      successMessage: 'Reply sent',
      onSuccess: () => {
        setDraft('')
        void queryClient.invalidateQueries({
          queryKey: ['chat-messages', deviceId, replyTargetJid],
        })
      },
    },
  )

  if (!currentEntry) return null

  const canPrev = activeIndex > 0 || senderIndex > 0
  const canNext =
    activeIndex < items.length - 1 ||
    (senderIndex >= 0 && senderIndex < statusEntries.length - 1)

  const onReply = () => {
    const trimmed = draft.trim()
    if (!trimmed || sendMutation.isPending) return
    sendMutation.mutate(trimmed)
  }

  const textContent = currentMessage?.content?.trim() || ''
  const headerTimeLabel =
    formatStatusTime(currentMessage?.timestamp || currentEntry.timestamp, true) ||
    'Just now'

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.viewerBackdrop} onPress={onClose}>
        <Pressable style={styles.viewerSheet} onPress={() => {}}>
          {items.length > 1 ? (
            <View style={styles.progressRow}>
              {items.map((msg, idx) => {
                const fillPercent =
                  idx < activeIndex ? 100 : idx === activeIndex ? currentProgress : 0

                return (
                  <TouchableOpacity
                    key={msg.id || idx}
                    style={styles.progressTrack}
                    onPress={() => {
                      setActiveIndex(idx)
                      setCurrentProgress(0)
                    }}
                    activeOpacity={0.8}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.min(100, Math.max(0, fillPercent))}%` },
                      ]}
                    />
                  </TouchableOpacity>
                )
              })}
            </View>
          ) : null}

          <View style={styles.viewerHeader}>
            <View style={styles.viewerSenderRow}>
              <PersonAvatar
                jid={currentEntry.senderJid}
                name={currentEntry.senderName}
                deviceId={deviceId}
                size={36}
              />
              <View style={styles.viewerSenderText}>
                <Text style={styles.viewerSenderName} numberOfLines={1}>
                  {currentEntry.senderName}
                </Text>
                <Text style={styles.viewerTime} numberOfLines={1}>
                  {headerTimeLabel}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.closeViewerBtn}
              onPress={onClose}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Close status viewer"
            >
              <Text style={styles.closeViewerGlyph}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.viewerStage}>
            <TouchableOpacity
              style={[styles.navArrowBtn, !canPrev && styles.navArrowDisabled]}
              disabled={!canPrev}
              onPress={handlePrev}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Previous status"
            >
              <Text style={styles.navArrowGlyph}>‹</Text>
            </TouchableOpacity>

            <View style={styles.stageCenter}>
              {broadcastQuery.isLoading && !currentMessage ? (
                <ActivityIndicator size="large" color="#25d366" />
              ) : !currentMessage ? (
                <Text style={styles.mutedCaption}>No status updates found.</Text>
              ) : hasMedia ? (
                <>
                  <View style={styles.mediaFrame}>
                    <StatusMediaStage
                      message={currentMessage}
                      deviceId={deviceId}
                      onMediaProgress={setCurrentProgress}
                      onMediaEnded={handleNext}
                    />
                  </View>
                  {textContent ? (
                    <View style={styles.captionBox}>
                      <FormattedText text={textContent} />
                    </View>
                  ) : null}
                </>
              ) : (
                <View
                  style={[
                    styles.textStatusCard,
                    {
                      backgroundColor: statusTextBgFor(
                        currentMessage.id || currentEntry.senderJid,
                      ),
                    },
                  ]}
                >
                  {textContent ? (
                    <FormattedText text={textContent} />
                  ) : (
                    <Text style={styles.mutedCaption}>Status update</Text>
                  )}
                </View>
              )}
            </View>

            <TouchableOpacity
              style={[styles.navArrowBtn, !canNext && styles.navArrowDisabled]}
              disabled={!canNext}
              onPress={handleNext}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Next status"
            >
              <Text style={styles.navArrowGlyph}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.replyBar}>
            <TextInput
              style={styles.replyInput}
              placeholder={`Reply to ${currentEntry.senderName}...`}
              placeholderTextColor="#8696a0"
              value={draft}
              onChangeText={setDraft}
              returnKeyType="send"
              onSubmitEditing={onReply}
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                draft.trim().length > 0 &&
                  !sendMutation.isPending &&
                  styles.sendBtnReady,
              ]}
              disabled={sendMutation.isPending || !draft.trim()}
              onPress={onReply}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Send reply"
            >
              {sendMutation.isPending ? (
                <ActivityIndicator size="small" color="#111b21" />
              ) : (
                <Text
                  style={[
                    styles.sendGlyph,
                    draft.trim().length > 0 && styles.sendGlyphReady,
                  ]}
                >
                  ➤
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    justifyContent: 'center',
    padding: 10,
  },
  viewerSheet: {
    flex: 1,
    maxHeight: '94%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#0b141a',
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#25d366',
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0b141a',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  viewerSenderRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  viewerSenderText: {
    flex: 1,
    gap: 1,
  },
  viewerSenderName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  viewerTime: {
    fontSize: 12,
    color: '#8696a0',
  },
  closeViewerBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeViewerGlyph: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  viewerStage: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0b141a',
    paddingHorizontal: 6,
    paddingVertical: 8,
    gap: 6,
  },
  navArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(32, 44, 51, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrowDisabled: {
    opacity: 0.2,
  },
  navArrowGlyph: {
    fontSize: 22,
    lineHeight: 24,
    fontWeight: '600',
    color: '#e9edef',
  },
  stageCenter: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mutedCaption: {
    fontSize: 12.5,
    color: '#8696a0',
    textAlign: 'center',
  },
  mediaFrame: {
    flex: 1,
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#000000',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  captionBox: {
    width: '100%',
    borderRadius: 12,
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  textStatusCard: {
    flex: 1,
    width: '100%',
    minHeight: 240,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    padding: 10,
  },
  replyInput: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#e9edef',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2a3942',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnReady: {
    backgroundColor: '#25d366',
  },
  sendGlyph: {
    fontSize: 15,
    color: '#8696a0',
  },
  sendGlyphReady: {
    color: '#0b141a',
    fontWeight: '700',
  },
})

import { useEffect, useRef, type ComponentRef } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import type { ChatInfo } from '../../../api/chat'
import type { NewsletterMetadata } from '../../../api/newsletter'
import { ChatControls } from '../../../features/chat/chat-controls'
import { senderDisplayName } from '../../../features/chat/display-name'
import { FormattedText } from '../../../features/chat/formatted-text'
import { MessageMedia } from '../../../features/chat/message-media'
import {
  formatChannelMessageMetaTime,
  resolveNewsletterFollowersLabel,
  resolveNewsletterTitle,
} from '../../../features/update/newsletter-helpers'
import { useChannelMessages } from '../../../hooks/use-channel-messages'
import { NewsletterAvatar } from './NewsletterAvatar'

export interface ChannelDetailPaneProps {
  chat: ChatInfo
  meta?: NewsletterMetadata
  deviceId: string
}

export function ChannelDetailPane({
  chat,
  meta,
  deviceId,
}: ChannelDetailPaneProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const {
    isLoading,
    messages,
    resolvedChat,
    draft,
    setDraft,
    handleSend,
    isSending,
  } = useChannelMessages(chat, deviceId)

  const title = resolveNewsletterTitle(resolvedChat, meta)
  const isVerified = meta?.thread_metadata?.verification === 'verified'
  const followersLabel = resolveNewsletterFollowersLabel(meta)

  useEffect(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: false })
    })
  }, [chat.jid, messages.length])

  return (
    <View style={styles.detailRoot}>
      <View style={styles.detailHeader}>
        <View style={styles.detailHeaderLeft}>
          <NewsletterAvatar
            chat={resolvedChat}
            meta={meta}
            deviceId={deviceId}
            size={34}
          />
          <View style={styles.detailTitleCol}>
            <View style={styles.detailTitleRow}>
              <Text style={styles.detailTitle} numberOfLines={1}>
                {title}
              </Text>
              {isVerified ? <Text style={styles.verifiedBadge}>✓</Text> : null}
            </View>
            {followersLabel ? (
              <Text style={styles.followersText} numberOfLines={1}>
                {followersLabel}
              </Text>
            ) : null}
          </View>
        </View>
        <ChatControls chat={resolvedChat} />
      </View>

      <View style={styles.threadCard}>
        <ScrollView
          ref={scrollRef}
          style={styles.messagesScroll}
          contentContainerStyle={styles.messagesContent}
          keyboardShouldPersistTaps="handled"
        >
          {isLoading ? (
            <View style={styles.centerPad}>
              <ActivityIndicator size="small" color="#25d366" />
            </View>
          ) : messages.length === 0 ? (
            <Text style={styles.emptyDetailText}>No channel updates found.</Text>
          ) : (
            messages.map((msg) => {
              const outgoing = Boolean(msg.is_from_me)
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.msgRow,
                    outgoing ? styles.msgRowOutgoing : styles.msgRowIncoming,
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      outgoing ? styles.bubbleOutgoing : styles.bubbleIncoming,
                    ]}
                  >
                    {!outgoing ? (
                      <Text style={styles.senderName} numberOfLines={1}>
                        {senderDisplayName(msg)}
                      </Text>
                    ) : null}
                    {msg.content ? <FormattedText text={msg.content} /> : null}
                    {msg.media_type ? (
                      <MessageMedia message={msg} deviceId={deviceId} />
                    ) : null}
                  </View>
                  <Text style={styles.msgMeta}>
                    {formatChannelMessageMetaTime(msg.timestamp)}
                  </Text>
                </View>
              )
            })
          )}
        </ScrollView>

        <View style={styles.composerWrap}>
          <TextInput
            style={styles.composerInput}
            placeholder="Post to channel..."
            placeholderTextColor="#8696a0"
            value={draft}
            onChangeText={setDraft}
            returnKeyType="send"
            onSubmitEditing={handleSend}
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              draft.trim().length > 0 && !isSending && styles.sendBtnReady,
            ]}
            disabled={isSending || !draft.trim()}
            onPress={handleSend}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Post to channel"
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#0b141a" />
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
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  detailRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    gap: 10,
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  detailHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  detailTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  detailTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  detailTitle: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  verifiedBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: '#25d366',
  },
  followersText: {
    fontSize: 11.5,
    color: '#8696a0',
  },
  threadCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  messagesScroll: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  messagesContent: {
    padding: 12,
    gap: 10,
  },
  centerPad: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyDetailText: {
    padding: 24,
    textAlign: 'center',
    fontSize: 13.5,
    color: '#8696a0',
  },
  msgRow: {
    maxWidth: '84%',
    gap: 3,
  },
  msgRowIncoming: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  msgRowOutgoing: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubble: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  bubbleIncoming: {
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
  },
  bubbleOutgoing: {
    backgroundColor: '#005c4b',
  },
  senderName: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#8696a0',
    marginBottom: 2,
  },
  msgMeta: {
    fontSize: 10.5,
    color: '#8696a0',
    paddingHorizontal: 2,
  },
  composerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    padding: 10,
  },
  composerInput: {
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

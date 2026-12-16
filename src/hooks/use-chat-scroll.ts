import { useCallback, useEffect, useRef } from 'react'
import type { FlatList, NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import type { MessageInfo } from '../api/chat'

export function useChatScroll({
  chatJid,
  messages,
}: {
  chatJid: string
  messages: MessageInfo[]
}) {
  const listRef = useRef<FlatList<MessageInfo>>(null)
  const seenMessageIdsRef = useRef<Set<string>>(new Set())
  const needsInitialBottomSnapRef = useRef<boolean>(true)
  const isNearBottomRef = useRef<boolean>(true)

  const scrollToLatestBottom = useCallback((animated: boolean) => {
    const runScroll = () => {
      listRef.current?.scrollToEnd({ animated })
    }
    requestAnimationFrame(() => {
      runScroll()
      setTimeout(runScroll, 50)
      setTimeout(runScroll, 180)
    })
  }, [])

  const markPinnedToBottom = useCallback(() => {
    needsInitialBottomSnapRef.current = false
    isNearBottomRef.current = true
  }, [])

  const trackSentOptimisticId = useCallback((id: string) => {
    seenMessageIdsRef.current.add(id)
  }, [])

  const handleListScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent
    const distanceFromBottom =
      contentSize.height - (contentOffset.y + layoutMeasurement.height)
    isNearBottomRef.current = distanceFromBottom <= 140
  }, [])

  const handleListContentSizeChange = useCallback(() => {
    if (needsInitialBottomSnapRef.current) {
      scrollToLatestBottom(false)
      return
    }
    if (isNearBottomRef.current) {
      listRef.current?.scrollToEnd({ animated: true })
    }
  }, [scrollToLatestBottom])

  const handleListLayout = useCallback(() => {
    if (needsInitialBottomSnapRef.current && messages.length > 0) {
      scrollToLatestBottom(false)
    }
  }, [messages.length, scrollToLatestBottom])

  const handleJumpToQuoted = useCallback(
    (targetId: string) => {
      const targetIndex = messages.findIndex((item) => item.id === targetId)
      if (targetIndex < 0) return
      try {
        listRef.current?.scrollToIndex({
          index: targetIndex,
          animated: true,
          viewPosition: 0.4,
        })
      } catch {
        // Ignore out-of-range scroll before layout measurement
      }
    },
    [messages],
  )

  useEffect(() => {
    seenMessageIdsRef.current = new Set()
    needsInitialBottomSnapRef.current = true
    isNearBottomRef.current = true
  }, [chatJid])

  useEffect(() => {
    if (messages.length === 0) return

    const lastMsg = messages[messages.length - 1]
    const hadNoSeenBefore = seenMessageIdsRef.current.size === 0
    const isNewTailMessage = lastMsg?.id ? !seenMessageIdsRef.current.has(lastMsg.id) : true

    for (const msg of messages) {
      if (msg.id) seenMessageIdsRef.current.add(msg.id)
    }

    if (needsInitialBottomSnapRef.current || hadNoSeenBefore) {
      needsInitialBottomSnapRef.current = false
      isNearBottomRef.current = true
      scrollToLatestBottom(false)
      return
    }

    if (isNewTailMessage && (isNearBottomRef.current || lastMsg?.is_from_me)) {
      isNearBottomRef.current = true
      scrollToLatestBottom(true)
    }
  }, [chatJid, messages, scrollToLatestBottom])

  return {
    listRef,
    scrollToLatestBottom,
    markPinnedToBottom,
    trackSentOptimisticId,
    handleListScroll,
    handleListContentSizeChange,
    handleListLayout,
    handleJumpToQuoted,
  }
}

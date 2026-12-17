import { useState, type Dispatch, type SetStateAction } from 'react'
import { useQueryClient } from '@tanstack/react-query'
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
} from '../../../../api/message'
import { exec } from '../../../../api/request'
import type {
  LocalMessagePatch,
  MessageActionKind,
} from '../../../../features/chat/message-actions.helpers'
import { useActionMutation } from '../../../../hooks/use-action-mutation'
import { ForwardModal, QuickEmojiModal } from './MessageActionModals'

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
      successMessage: 'Message deleted for all',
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
      const current = prev[messageId]?.emojis ?? []
      const nextEmojis = current.length === 1 && current[0] === emoji ? [] : [emoji]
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
      [messageId]: { ...(prev[messageId] ?? {}), deleted: true, deletedForMe: true },
    }))
    deleteMutation.mutate(messageId)
  }

  const handleDeleteForAll = (messageId: string) => {
    setPatches((prev) => ({
      ...prev,
      [messageId]: { ...(prev[messageId] ?? {}), deletedForAll: true },
    }))
    revokeMutation.mutate(messageId)
  }

  const handleSelectAction = (
    action: MessageActionKind,
    messageId: string,
    _isDeleted = false,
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
    if (action === 'delete for me') {
      handleDeleteForMe(messageId)
      return
    }
    if (action === 'delete for all') {
      handleDeleteForAll(messageId)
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
    </>
  )

  return {
    handleQuickReact,
    handleSaveEdit,
    handleSelectAction,
    actionModals,
  }
}

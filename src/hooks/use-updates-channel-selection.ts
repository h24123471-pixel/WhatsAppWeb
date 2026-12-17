import { useCallback, useEffect, useState } from 'react'
import type { ChatInfo } from '../api/chat'
import type { NewsletterMetadata } from '../api/newsletter'
import { selectedChatForDevice, type ChatSelection } from '../features/chat/device-scope'

export function useUpdatesChannelSelection(device: string | null | undefined) {
  const [selection, setSelection] = useState<ChatSelection | null>(null)
  const [selectedMeta, setSelectedMeta] = useState<NewsletterMetadata | undefined>(undefined)
  const [mobileChannelOpen, setMobileChannelOpen] = useState(false)

  const selectedChannel = selectedChatForDevice(selection, device ?? null)

  useEffect(() => {
    if (!selectedChannel) {
      setMobileChannelOpen(false)
      setSelectedMeta(undefined)
    }
  }, [selectedChannel])

  const handleSelectChannel = useCallback(
    (chat: ChatInfo, meta?: NewsletterMetadata) => {
      if (!device) return
      setSelection({ deviceId: device, chat })
      setSelectedMeta(meta)
      setMobileChannelOpen(true)
    },
    [device],
  )

  const closeMobileChannel = useCallback(() => {
    setMobileChannelOpen(false)
  }, [])

  return {
    selectedChannel,
    selectedMeta,
    mobileChannelOpen,
    handleSelectChannel,
    closeMobileChannel,
  }
}

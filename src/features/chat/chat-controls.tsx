import { useState } from 'react'
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { archiveChat, pinChat, setDisappearing, type ChatInfo } from '../../api/chat'
import { toApiError } from '../../lib/api-error'

const DISAPPEARING_OPTIONS: { label: string; seconds: number }[] = [
  { label: 'Off', seconds: 0 },
  { label: '24 hours', seconds: 86_400 },
  { label: '7 days', seconds: 604_800 },
  { label: '90 days', seconds: 7_776_000 },
]

export function ChatControls({
  chat,
  onFeedback,
}: {
  chat: ChatInfo
  onFeedback?: (message: string, variant: 'success' | 'error') => void
}) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()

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

  return (
    <View>
      <TouchableOpacity
        style={styles.trigger}
        onPress={() => setOpen(true)}
        accessibilityLabel="Chat actions"
        activeOpacity={0.75}
      >
        <Text style={styles.triggerText}>⋮</Text>
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.menu} onPress={() => {}}>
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
          </Pressable>
        </Pressable>
      </Modal>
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
  triggerText: {
    fontSize: 20,
    lineHeight: 22,
    color: '#aebac1',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.72)',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
  },
  menu: {
    width: 220,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 6,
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

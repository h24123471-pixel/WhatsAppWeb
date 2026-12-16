import { useState } from 'react'
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { X } from 'lucide-react-native'
import { PICKER_EMOJIS } from '../../../../features/chat/message-actions.helpers'

export function QuickEmojiModal({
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

export function ForwardModal({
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

const styles = StyleSheet.create({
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
})

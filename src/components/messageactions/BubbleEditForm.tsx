import { useState } from 'react'
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { BUBBLE_BODY_TEXT } from '../../../../features/chat/message-actions.helpers'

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

const styles = StyleSheet.create({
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
})

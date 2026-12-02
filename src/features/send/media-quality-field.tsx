import { useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import type { MediaQuality } from '../../api/send'

const OPTIONS: { value: MediaQuality; label: string }[] = [
  { value: 'standard', label: 'Standard' },
  { value: 'hd', label: 'HD' },
  { value: 'original', label: 'Original' },
]

const descriptions: Record<MediaQuality, string> = {
  standard: 'Optimized for smaller uploads.',
  hd: 'Higher resolution with a larger upload.',
  original: 'Send the original file without compression.',
}

export function MediaQualityField({
  value,
  onChange,
}: {
  value: MediaQuality
  onChange: (value: MediaQuality) => void
}) {
  const [open, setOpen] = useState(false)
  const selectedLabel = OPTIONS.find((item) => item.value === value)?.label ?? value

  return (
    <View style={styles.field}>
      <Text style={styles.label}>Media quality</Text>

      <TouchableOpacity
        style={styles.selectTrigger}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.selectText} numberOfLines={1} ellipsizeMode="tail">
          {selectedLabel}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </TouchableOpacity>

      <Text style={styles.description}>{descriptions[value]}</Text>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Media quality</Text>
            {OPTIONS.map((item) => {
              const active = item.value === value
              return (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => {
                    onChange(item.value)
                    setOpen(false)
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {item.label}
                  </Text>
                  {active ? <Text style={styles.check}>✓</Text> : null}
                </TouchableOpacity>
              )
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  selectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#e9edef',
  },
  chevron: {
    fontSize: 12,
    color: '#8696a0',
  },
  description: {
    fontSize: 12,
    lineHeight: 17,
    color: '#8696a0',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 320,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 8,
  },
  modalTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8696a0',
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionRowActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
  },
  optionText: {
    fontSize: 14,
    color: '#e9edef',
  },
  optionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  check: {
    fontSize: 14,
    color: '#25d366',
    fontWeight: '700',
  },
})

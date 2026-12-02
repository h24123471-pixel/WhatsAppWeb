import { useState } from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { composeJid, isStatus, recipientOptions, type RecipientType } from '../../lib/jid'

export interface RecipientValue {
  phone: string
  type: RecipientType
}

export function RecipientField({
  value,
  onChange,
  showStatus = false,
}: {
  value: RecipientValue
  onChange: (value: RecipientValue) => void
  showStatus?: boolean
}) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const options = recipientOptions.filter((option) => showStatus || option.value !== 'status')
  const selectedOption = options.find((option) => option.value === value.type) ?? options[0]
  const jid = composeJid(value.phone, value.type)

  return (
    <View style={styles.container}>
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Recipient type</Text>

        <TouchableOpacity
          style={[styles.selectTrigger, pickerOpen && styles.selectTriggerOpen]}
          onPress={() => setPickerOpen(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.selectValue} numberOfLines={1}>
            {selectedOption?.label ?? value.type}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </TouchableOpacity>

        <Modal
          visible={pickerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setPickerOpen(false)}
        >
          <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)}>
            <Pressable style={styles.modalCard} onPress={() => {}}>
              <Text style={styles.modalTitle}>Recipient type</Text>
              <ScrollView style={styles.optionsList}>
                {options.map((option) => {
                  const active = option.value === value.type
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[styles.optionRow, active && styles.optionRowActive]}
                      onPress={() => {
                        onChange({ ...value, type: option.value as RecipientType })
                        setPickerOpen(false)
                      }}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {option.label}
                      </Text>
                      {active ? <Text style={styles.checkmark}>✓</Text> : null}
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>
      </View>

      {!isStatus(value.type) ? (
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Phone / Group ID</Text>
          <TextInput
            style={styles.input}
            placeholder="255xxxxxxxxxx"
            placeholderTextColor="#8696a0"
            value={value.phone}
            onChangeText={(text) => onChange({ ...value, phone: text })}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {jid ? (
            <Text style={styles.jidText} selectable>
              {jid}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 16,
  },
  fieldGroup: {
    flexDirection: 'column',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  selectTrigger: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
  },
  selectTriggerOpen: {
    borderColor: '#25d366',
  },
  selectValue: {
    flex: 1,
    fontSize: 14,
    color: '#e9edef',
  },
  chevron: {
    fontSize: 13,
    color: '#8696a0',
    marginLeft: 8,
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
    maxWidth: 360,
    maxHeight: '75%',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 12,
    gap: 6,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  optionsList: {
    maxHeight: 280,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  optionRowActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
  },
  optionText: {
    fontSize: 14,
    color: '#e9edef',
  },
  optionTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 15,
    fontWeight: '700',
    color: '#25d366',
  },
  input: {
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  jidText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
})

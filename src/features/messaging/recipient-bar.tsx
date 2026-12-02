import { useEffect, useState } from 'react'
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useRecipientStore } from '../../stores/recipient'

type StoreRecipientType = 'status' | 'user' | 'group' | 'newsletter' | 'lid'
type RecipientType = StoreRecipientType

interface RecentRecipientItem {
  type: StoreRecipientType
  phone: string
}

const recipientOptions: { value: RecipientType; label: string }[] = [
  { value: 'user', label: 'User' },
  { value: 'group', label: 'Group' },
  { value: 'status', label: 'Status' },
]

const isStatus = (type: StoreRecipientType) => type === 'status'

const composeJid = (phone: string, type: StoreRecipientType) => {
  if (isStatus(type)) return 'status@broadcast'
  const identifier = phone.trim()
  if (!identifier) return ''
  if (type === 'group') return `${identifier}@g.us`
  if (type === 'newsletter') return `${identifier}@newsletter`
  if (type === 'lid') return `${identifier}@lid`
  return `${identifier}@s.whatsapp.net`
}

/**
 * The shared recipient bar: entered once here, consumed by every form that
 * calls useRecipientJid(). Used by the Messaging and Account workspaces.
 */
export function RecipientBar({ showStatus = true }: { showStatus?: boolean }) {
  const { recipient, recents, setRecipient, pushRecent } = useRecipientStore()

  const [typeModalOpen, setTypeModalOpen] = useState(false)
  const [recentsModalOpen, setRecentsModalOpen] = useState(false)

  const currentType = recipient.type as StoreRecipientType
  const options = recipientOptions.filter(
    (option) => showStatus || option.value !== 'status',
  )
  const selectedOption = options.find((option) => option.value === currentType)
  const jid = composeJid(recipient.phone, currentType)

  useEffect(() => {
    if (!showStatus && isStatus(currentType)) {
      setRecipient({ ...recipient, type: 'user' })
    }
  }, [showStatus, currentType, recipient, setRecipient])

  const handleSelectType = (type: RecipientType) => {
    setRecipient({ ...recipient, type })
    setTypeModalOpen(false)
  }

  const handleBlurPhone = () => {
    if (recipient.phone.trim()) {
      pushRecent(recipient)
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.typeColumn}>
          <Text style={styles.label}>Recipient type</Text>
          <TouchableOpacity
            style={styles.selectTrigger}
            onPress={() => setTypeModalOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.selectValue} numberOfLines={1} ellipsizeMode="tail">
              {selectedOption?.label ?? currentType}
            </Text>
            <Text style={styles.chevron}>▾</Text>
          </TouchableOpacity>
        </View>

        {!isStatus(currentType) ? (
          <View style={styles.phoneColumn}>
            <Text style={styles.label}>Phone / Group ID</Text>
            <TextInput
              style={styles.input}
              placeholder="255xxxxxxxxxx"
              placeholderTextColor="#8696a0"
              value={recipient.phone}
              onChangeText={(text) => setRecipient({ ...recipient, phone: text })}
              onBlur={handleBlurPhone}
              keyboardType="phone-pad"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
        ) : null}

        {recents.length > 0 ? (
          <TouchableOpacity
            style={styles.recentsBtn}
            accessibilityLabel="Recent recipients"
            onPress={() => setRecentsModalOpen(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.recentsBtnText}>↺</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {jid ? (
        <View style={styles.jidBox}>
          <Text style={styles.jidText} selectable numberOfLines={1} ellipsizeMode="tail">
            {jid}
          </Text>
        </View>
      ) : null}

      <Modal
        visible={typeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTypeModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setTypeModalOpen(false)}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <Text style={styles.menuTitle}>Recipient type</Text>
            {options.map((option) => {
              const active = option.value === currentType
              return (
                <TouchableOpacity
                  key={option.value}
                  style={[styles.menuItem, active && styles.menuItemActive]}
                  onPress={() => handleSelectType(option.value)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.menuText, active && styles.menuTextActive]}>
                    {option.label}
                  </Text>
                  {active ? <Text style={styles.checkmark}>✓</Text> : null}
                </TouchableOpacity>
              )
            })}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={recentsModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRecentsModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setRecentsModalOpen(false)}>
          <Pressable style={styles.menuCard} onPress={() => {}}>
            <Text style={styles.menuTitle}>Recent recipients</Text>
            {(recents as RecentRecipientItem[]).map((recent) => {
              const typeLabel =
                recipientOptions.find((option) => option.value === recent.type)?.label ??
                recent.type
              return (
                <TouchableOpacity
                  key={`${recent.type}:${recent.phone}`}
                  style={styles.menuItem}
                  onPress={() => {
                    setRecipient(recent)
                    setRecentsModalOpen(false)
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={styles.recentPhone} numberOfLines={1} ellipsizeMode="tail">
                    {recent.phone}
                  </Text>
                  <Text style={styles.recentType}>{typeLabel}</Text>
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
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 10,
  },
  typeColumn: {
    width: 156,
    gap: 6,
  },
  phoneColumn: {
    flex: 1,
    minWidth: 160,
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: '#8696a0',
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
    gap: 6,
  },
  selectValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  chevron: {
    fontSize: 12,
    color: '#8696a0',
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    color: '#e9edef',
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  recentsBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentsBtnText: {
    fontSize: 16,
    color: '#25d366',
    fontWeight: '600',
  },
  jidBox: {
    borderRadius: 6,
    backgroundColor: '#0b141a',
    borderWidth: 1,
    borderColor: '#222e35',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  jidText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#25d366',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  menuCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 340,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingVertical: 8,
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8696a0',
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  menuItemActive: {
    backgroundColor: 'rgba(37, 211, 102, 0.1)',
  },
  menuText: {
    fontSize: 14,
    color: '#e9edef',
  },
  menuTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  checkmark: {
    fontSize: 14,
    color: '#25d366',
    fontWeight: '700',
  },
  recentPhone: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
  recentType: {
    fontSize: 12,
    color: '#8696a0',
  },
})

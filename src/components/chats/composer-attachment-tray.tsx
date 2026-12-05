import { useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import {
  BarChart2,
  Calendar,
  Camera,
  CreditCard,
  FileText,
  Image as ImageIcon,
  MapPin,
  Store,
  User,
  X,
  Zap,
} from 'lucide-react-native'
import {
  sendContact,
  sendFile,
  sendImage,
  sendLocation,
  sendPoll,
} from '../../api/send'
import { ScheduleFields } from '../../features/send/schedule-fields'
import { useScheduleDraft } from '../../features/send/use-schedule-draft'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'

export type ComposerTrayActionId =
  | 'document'
  | 'camera'
  | 'gallery'
  | 'payments'
  | 'catalogue'
  | 'quick-reply'
  | 'location'
  | 'contact'
  | 'poll'
  | 'event'

interface TrayItemConfig {
  id: ComposerTrayActionId
  label: string
  iconBg: string
  iconColor: string
  borderColor: string
  badge?: string
}

const TRAY_ITEMS: TrayItemConfig[] = [
  {
    id: 'document',
    label: 'Document',
    iconBg: 'rgba(99, 102, 241, 0.2)',
    iconColor: '#818cf8',
    borderColor: 'rgba(129, 140, 248, 0.3)',
  },
  {
    id: 'camera',
    label: 'Camera',
    iconBg: 'rgba(244, 63, 94, 0.2)',
    iconColor: '#fb7185',
    borderColor: 'rgba(251, 113, 133, 0.3)',
  },
  {
    id: 'gallery',
    label: 'Gallery',
    iconBg: 'rgba(168, 85, 247, 0.2)',
    iconColor: '#c084fc',
    borderColor: 'rgba(192, 132, 252, 0.3)',
  },
  {
    id: 'payments',
    label: 'Payments',
    iconBg: 'rgba(20, 184, 166, 0.2)',
    iconColor: '#2dd4bf',
    borderColor: 'rgba(45, 212, 191, 0.3)',
  },
  {
    id: 'catalogue',
    label: 'Catalogue',
    iconBg: 'rgba(16, 185, 129, 0.2)',
    iconColor: '#34d399',
    borderColor: 'rgba(52, 211, 153, 0.3)',
    badge: 'New',
  },
  {
    id: 'quick-reply',
    label: 'Quick Reply',
    iconBg: 'rgba(245, 158, 11, 0.2)',
    iconColor: '#fbbf24',
    borderColor: 'rgba(251, 191, 36, 0.3)',
  },
  {
    id: 'location',
    label: 'Location',
    iconBg: 'rgba(37, 211, 102, 0.2)',
    iconColor: '#25d366',
    borderColor: 'rgba(37, 211, 102, 0.35)',
  },
  {
    id: 'contact',
    label: 'Contact',
    iconBg: 'rgba(14, 165, 233, 0.2)',
    iconColor: '#38bdf8',
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  {
    id: 'poll',
    label: 'Poll',
    iconBg: 'rgba(249, 115, 22, 0.2)',
    iconColor: '#fb923c',
    borderColor: 'rgba(251, 146, 60, 0.3)',
  },
  {
    id: 'event',
    label: 'Event',
    iconBg: 'rgba(236, 72, 153, 0.2)',
    iconColor: '#f472b6',
    borderColor: 'rgba(244, 114, 182, 0.3)',
  },
]

function TrayActionIcon({ id, color }: { id: ComposerTrayActionId; color: string }) {
  const strokeWidth = 2

  switch (id) {
    case 'document':
      return <FileText size={20} color={color} strokeWidth={strokeWidth} />
    case 'camera':
      return <Camera size={20} color={color} strokeWidth={strokeWidth} />
    case 'gallery':
      return <ImageIcon size={20} color={color} strokeWidth={strokeWidth} />
    case 'payments':
      return <CreditCard size={20} color={color} strokeWidth={strokeWidth} />
    case 'catalogue':
      return <Store size={20} color={color} strokeWidth={strokeWidth} />
    case 'quick-reply':
      return <Zap size={20} color={color} strokeWidth={strokeWidth} />
    case 'location':
      return <MapPin size={20} color={color} strokeWidth={strokeWidth} />
    case 'contact':
      return <User size={20} color={color} strokeWidth={strokeWidth} />
    case 'poll':
      return <BarChart2 size={20} color={color} strokeWidth={strokeWidth} />
    case 'event':
      return <Calendar size={20} color={color} strokeWidth={strokeWidth} />
  }
}

const QUICK_REPLIES = [
  'Nipo hewani sasa hivi.',
  'Asante sana kwa taarifa!',
  'Nitakujibu baada ya dakika chache.',
  'Sawa, imeeleweka vizuri.',
]

function TrayMediaForm({
  mode,
  phone,
  onDone,
}: {
  mode: 'document' | 'camera' | 'gallery'
  phone: string
  onDone: () => void
}) {
  const [filePathOrUri, setFilePathOrUri] = useState('')
  const [fileUrl, setFileUrl] = useState('')
  const [caption, setCaption] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const isFile = mode === 'document'
  const mutation = useActionMutation(isFile ? sendFile : sendImage, {
    successMessage: (r) =>
      r.schedule_id ? r.status : isFile ? 'Document sent' : 'Image sent',
    onSuccess: () => {
      setFilePathOrUri('')
      setFileUrl('')
      setCaption('')
      reset()
      onDone()
    },
  })

  const trimmedUri = filePathOrUri.trim()
  const trimmedUrl = fileUrl.trim()
  const canSubmit = Boolean(phone) && Boolean(trimmedUri || trimmedUrl) && !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    mutation.mutate({
      phone,
      filePath: trimmedUri || undefined,
      fileUrl: trimmedUrl || undefined,
      caption: caption.trim() || undefined,
      ...draft,
    } as Parameters<typeof sendFile>[0])
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>{mode}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>
          {isFile ? 'Local file path / URI' : 'Local image path / URI'}
        </Text>
        <TextInput
          style={styles.input}
          value={filePathOrUri}
          onChangeText={setFilePathOrUri}
          placeholder={isFile ? 'file:///... or /storage/...' : 'file:///.../photo.jpg'}
          placeholderTextColor="#8696a0"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Or URL</Text>
        <TextInput
          style={styles.input}
          value={fileUrl}
          onChangeText={setFileUrl}
          placeholder="https://..."
          placeholderTextColor="#8696a0"
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Caption</Text>
        <TextInput
          style={styles.input}
          value={caption}
          onChangeText={setCaption}
          placeholder="Optional caption..."
          placeholderTextColor="#8696a0"
        />
      </View>

      <ScheduleFields draft={draft} patch={patch} />

      <TouchableOpacity
        style={[styles.primaryBtn, !canSubmit && styles.primaryBtnDisabled]}
        disabled={!canSubmit}
        onPress={onSubmit}
        activeOpacity={0.8}
      >
        {mutation.isPending ? (
          <ActivityIndicator size="small" color="#0b141a" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {mutation.isPending ? 'Sending...' : `Send ${mode}`}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  )
}

function TrayLocationForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendLocation, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Location sent'),
    onSuccess: () => {
      setLatitude('')
      setLongitude('')
      reset()
      onDone()
    },
  })

  const canSubmit =
    Boolean(phone) &&
    Boolean(latitude.trim()) &&
    Boolean(longitude.trim()) &&
    !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    mutation.mutate({
      phone,
      latitude: latitude.trim(),
      longitude: longitude.trim(),
      ...draft,
    })
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Location</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.twoColRow}>
        <View style={[styles.fieldGroup, styles.halfCol]}>
          <Text style={styles.label}>Latitude</Text>
          <TextInput
            style={styles.input}
            value={latitude}
            onChangeText={setLatitude}
            placeholder="-6.7924"
            placeholderTextColor="#8696a0"
            keyboardType="decimal-pad"
          />
        </View>
        <View style={[styles.fieldGroup, styles.halfCol]}>
          <Text style={styles.label}>Longitude</Text>
          <TextInput
            style={styles.input}
            value={longitude}
            onChangeText={setLongitude}
            placeholder="39.2083"
            placeholderTextColor="#8696a0"
            keyboardType="decimal-pad"
          />
        </View>
      </View>

      <ScheduleFields draft={draft} patch={patch} />

      <TouchableOpacity
        style={[styles.primaryBtn, !canSubmit && styles.primaryBtnDisabled]}
        disabled={!canSubmit}
        onPress={onSubmit}
        activeOpacity={0.8}
      >
        {mutation.isPending ? (
          <ActivityIndicator size="small" color="#0b141a" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {mutation.isPending ? 'Sending...' : 'Send location'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  )
}

function TrayContactForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendContact, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Contact sent'),
    onSuccess: () => {
      setContactName('')
      setContactPhone('')
      reset()
      onDone()
    },
  })

  const canSubmit =
    Boolean(phone) &&
    Boolean(contactName.trim()) &&
    Boolean(contactPhone.trim()) &&
    !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    mutation.mutate({
      phone,
      contact_name: contactName.trim(),
      contact_phone: contactPhone.trim(),
      ...draft,
    })
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Contact</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Contact name</Text>
        <TextInput
          style={styles.input}
          value={contactName}
          onChangeText={setContactName}
          placeholder="Full name"
          placeholderTextColor="#8696a0"
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Contact phone</Text>
        <TextInput
          style={styles.input}
          value={contactPhone}
          onChangeText={setContactPhone}
          placeholder="2557..."
          placeholderTextColor="#8696a0"
          keyboardType="phone-pad"
        />
      </View>

      <ScheduleFields draft={draft} patch={patch} />

      <TouchableOpacity
        style={[styles.primaryBtn, !canSubmit && styles.primaryBtnDisabled]}
        disabled={!canSubmit}
        onPress={onSubmit}
        activeOpacity={0.8}
      >
        {mutation.isPending ? (
          <ActivityIndicator size="small" color="#0b141a" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {mutation.isPending ? 'Sending...' : 'Send contact'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  )
}

function TrayPollForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<string[]>(['', ''])
  const [maxAnswerText, setMaxAnswerText] = useState('1')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendPoll, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Poll sent'),
    onSuccess: () => {
      setQuestion('')
      setOptions(['', ''])
      setMaxAnswerText('1')
      reset()
      onDone()
    },
  })

  const setOption = (idx: number, val: string) =>
    setOptions((prev) => prev.map((item, i) => (i === idx ? val : item)))

  const cleanOptions = options.map((o) => o.trim()).filter(Boolean)
  const canSubmit =
    Boolean(phone) &&
    Boolean(question.trim()) &&
    cleanOptions.length >= 2 &&
    !mutation.isPending

  const onSubmit = () => {
    if (!canSubmit) return
    const parsedMax = Math.max(1, Number.parseInt(maxAnswerText, 10) || 1)
    mutation.mutate({
      phone,
      question: question.trim(),
      options: cleanOptions,
      max_answer: parsedMax,
      ...draft,
    })
  }

  return (
    <View style={styles.formStack}>
      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Poll</Text>
        <TouchableOpacity style={styles.backBtn} onPress={onDone} activeOpacity={0.75}>
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Question</Text>
        <TextInput
          style={styles.input}
          value={question}
          onChangeText={setQuestion}
          placeholder="Ask a question..."
          placeholderTextColor="#8696a0"
        />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Options</Text>
        {options.map((opt, idx) => (
          <View key={idx} style={styles.optionRow}>
            <TextInput
              style={[styles.input, styles.optionInput]}
              value={opt}
              onChangeText={(val) => setOption(idx, val)}
              placeholder={`Option ${idx + 1}`}
              placeholderTextColor="#8696a0"
            />
            <TouchableOpacity
              style={[styles.removeOptionBtn, options.length <= 2 && styles.disabledBtn]}
              disabled={options.length <= 2}
              onPress={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
              activeOpacity={0.75}
            >
              <X size={14} color="#e9edef" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        ))}

        <TouchableOpacity
          style={styles.addOptionBtn}
          onPress={() => setOptions((prev) => [...prev, ''])}
          activeOpacity={0.75}
        >
          <Text style={styles.addOptionText}>+ Add option</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Max answers</Text>
        <TextInput
          style={styles.input}
          value={maxAnswerText}
          onChangeText={setMaxAnswerText}
          keyboardType="number-pad"
          placeholder="1"
          placeholderTextColor="#8696a0"
        />
      </View>

      <ScheduleFields draft={draft} patch={patch} />

      <TouchableOpacity
        style={[styles.primaryBtn, !canSubmit && styles.primaryBtnDisabled]}
        disabled={!canSubmit}
        onPress={onSubmit}
        activeOpacity={0.8}
      >
        {mutation.isPending ? (
          <ActivityIndicator size="small" color="#0b141a" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {mutation.isPending ? 'Sending...' : 'Send poll'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  )
}

interface ComposerAttachmentTrayProps {
  open: boolean
  onClose: () => void
  onSelect: (action: ComposerTrayActionId) => void
  recipientJid?: string
  onInsertQuickReply?: (text: string) => void
}

export function ComposerAttachmentTray({
  open,
  onClose,
  onSelect,
  recipientJid,
  onInsertQuickReply,
}: ComposerAttachmentTrayProps) {
  const storeJid = useRecipientJid()
  const targetPhone = recipientJid || storeJid
  const [activeTool, setActiveTool] = useState<ComposerTrayActionId | null>(null)

  if (!open) return null

  const closeAll = () => {
    setActiveTool(null)
    onClose()
  }

  const handlePick = (id: ComposerTrayActionId) => {
    onSelect(id)
    if (
      id === 'document' ||
      id === 'camera' ||
      id === 'gallery' ||
      id === 'location' ||
      id === 'contact' ||
      id === 'poll' ||
      id === 'quick-reply' ||
      id === 'payments' ||
      id === 'catalogue' ||
      id === 'event'
    ) {
      setActiveTool(id)
    }
  }

  return (
    <View style={styles.trayContainer}>
      <View style={styles.trayTopBar}>
        <View style={styles.dragHandle} />
        <TouchableOpacity
          style={styles.closeTrayBtn}
          onPress={closeAll}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Close panel"
        >
          <X size={14} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>
      </View>

      {activeTool === null ? (
        <View style={styles.grid}>
          {TRAY_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.gridCell}
              onPress={() => handlePick(item.id)}
              activeOpacity={0.75}
            >
              {item.badge ? (
                <View style={styles.badgePill}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              ) : null}
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: item.iconBg,
                    borderColor: item.borderColor,
                  },
                ]}
              >
                <TrayActionIcon id={item.id} color={item.iconColor} />
              </View>
              <Text style={styles.gridLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <ScrollView
          style={styles.toolScroll}
          contentContainerStyle={styles.toolScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {activeTool === 'document' ||
          activeTool === 'camera' ||
          activeTool === 'gallery' ? (
            <TrayMediaForm
              mode={activeTool}
              phone={targetPhone}
              onDone={() => setActiveTool(null)}
            />
          ) : null}

          {activeTool === 'location' ? (
            <TrayLocationForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          ) : null}

          {activeTool === 'contact' ? (
            <TrayContactForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          ) : null}

          {activeTool === 'poll' ? (
            <TrayPollForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          ) : null}

          {activeTool === 'quick-reply' ? (
            <View style={styles.formStack}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>Quick Reply</Text>
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={() => setActiveTool(null)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.backBtnText}>Back</Text>
                </TouchableOpacity>
              </View>
              {QUICK_REPLIES.map((reply) => (
                <TouchableOpacity
                  key={reply}
                  style={styles.quickReplyItem}
                  onPress={() => {
                    onInsertQuickReply?.(reply)
                    closeAll()
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={styles.quickReplyText}>{reply}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {activeTool === 'payments' ||
          activeTool === 'catalogue' ||
          activeTool === 'event' ? (
            <View style={styles.formStack}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>{activeTool}</Text>
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={() => setActiveTool(null)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.backBtnText}>Back</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.unsupportedNote}>
                Endpoint ya <Text style={styles.monoInline}>{activeTool}</Text> haipo kwenye{' '}
                <Text style={styles.monoInline}>src/api/send.ts</Text> bado.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  trayContainer: {
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 12,
  },
  trayTopBar: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(233, 237, 239, 0.22)',
  },
  closeTrayBtn: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202c33',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: 4,
  },
  gridCell: {
    width: '20%',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 6,
    position: 'relative',
  },
  badgePill: {
    position: 'absolute',
    top: 2,
    right: 4,
    zIndex: 2,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0b141a',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridLabel: {
    fontSize: 11,
    color: '#d1d7db',
    textAlign: 'center',
  },
  toolScroll: {
    maxHeight: 280,
  },
  toolScrollContent: {
    paddingTop: 4,
    paddingBottom: 6,
  },
  formStack: {
    gap: 10,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingBottom: 8,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#25d366',
    textTransform: 'capitalize',
  },
  backBtn: {
    borderRadius: 999,
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  backBtnText: {
    fontSize: 12,
    color: '#e9edef',
  },
  fieldGroup: {
    gap: 5,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: '#d1d7db',
  },
  input: {
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#0b141a',
    color: '#e9edef',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
  },
  halfCol: {
    flex: 1,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  optionInput: {
    flex: 1,
  },
  removeOptionBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  addOptionBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  addOptionText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  primaryBtn: {
    height: 40,
    borderRadius: 8,
    backgroundColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  quickReplyItem: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  quickReplyText: {
    fontSize: 13.5,
    color: '#e9edef',
  },
  unsupportedNote: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
  },
  monoInline: {
    fontFamily: 'monospace',
    color: '#e9edef',
  },
})

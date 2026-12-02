import { useState, type Dispatch, type SetStateAction } from 'react'
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import {
  interactiveRequest,
  sendInteractive,
  type InteractiveButton,
  type InteractivePayload,
} from '../../api/send'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'

type Mode = 'buttons' | 'location' | 'carousel'
type ButtonKind = 'quick_reply' | 'cta_url' | 'cta_copy' | 'cta_call' | 'single_select'

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

export interface PickedCardImage {
  /** Raw base64 string (without data-URL prefix). */
  base64: string
  /** Optional file size in bytes for enforcing the 2 MB limit. */
  size?: number
  /** Optional mime type (e.g. image/jpeg or image/png). */
  mimeType?: string
  /** Optional display name or URI for UI feedback. */
  label?: string
}

export type PickCardImageHandler = (
  cardKey: number,
  cardIndex: number,
) => Promise<PickedCardImage | undefined | null> | PickedCardImage | undefined | null

const MAX_BUTTONS = 10
const MAX_CARDS = 10
// The backend rejects carousel images over 2 MB decoded.
const MAX_CARD_IMAGE_BYTES = 2_000_000

const modeDescriptions: Record<Mode, string> = {
  buttons: 'Up to 10 reply, link, copy, call or list buttons under the text.',
  location: 'Asks the recipient to share their location.',
  carousel: '2–10 swipeable cards, each with an optional image and its own buttons.',
}

const modeLabels: Record<Mode, string> = {
  buttons: 'Buttons',
  location: 'Location request',
  carousel: 'Image carousel',
}

const kinds: Record<
  ButtonKind,
  { label: string; key: string; field: string; placeholder: string }
> = {
  quick_reply: { label: 'Quick reply', key: 'id', field: 'Reply ID', placeholder: 'confirm' },
  cta_url: { label: 'Open URL', key: 'url', field: 'URL', placeholder: 'https://example.com' },
  cta_copy: { label: 'Copy code', key: 'copy_code', field: 'Code', placeholder: 'PROMO2026' },
  cta_call: {
    label: 'Call',
    key: 'phone_number',
    field: 'Phone number',
    placeholder: '+15551234567',
  },
  single_select: { label: 'List', key: '', field: 'Section title', placeholder: 'Options' },
}

interface RowDraft {
  id: string
  title: string
  description: string
}

interface ButtonDraft {
  name: ButtonKind
  text: string
  /** id/url/copy_code/phone_number, or the section title of a list. */
  value: string
  rows: RowDraft[]
}

interface CardDraft {
  key: number
  image?: string
  imageLabel?: string
  /** An image pick/read is in flight; sending now would omit it. */
  reading?: boolean
  title: string
  body: string
  footer: string
  buttons: ButtonDraft[]
}

let nextCardKey = 0

const newRow = (): RowDraft => ({ id: '', title: '', description: '' })
const newButton = (): ButtonDraft => ({
  name: 'quick_reply',
  text: '',
  value: '',
  rows: [newRow()],
})
const newCard = (): CardDraft => ({
  key: nextCardKey++,
  title: '',
  body: '',
  footer: '',
  buttons: [newButton()],
})

function toButton(draft: ButtonDraft): InteractiveButton {
  if (draft.name === 'single_select') {
    return {
      name: draft.name,
      params: {
        title: draft.text,
        sections: [
          {
            title: draft.value || undefined,
            rows: draft.rows.map((row) => ({
              id: row.id,
              title: row.title,
              description: row.description || undefined,
            })),
          },
        ],
      },
    }
  }
  return {
    name: draft.name,
    params: { display_text: draft.text, [kinds[draft.name].key]: draft.value },
  }
}

function update<T>(items: T[], index: number, patch: Partial<T>): T[] {
  return items.map((item, i) => (i === index ? { ...item, ...patch } : item))
}

function ButtonKindPicker({
  value,
  onChange,
}: {
  value: ButtonKind
  onChange: (next: ButtonKind) => void
}) {
  const [open, setOpen] = useState(false)
  const currentLabel = kinds[value]?.label ?? value

  return (
    <View>
      <TouchableOpacity style={styles.kindBtn} onPress={() => setOpen(true)} activeOpacity={0.8}>
        <Text style={styles.kindBtnText} numberOfLines={1} ellipsizeMode="tail">
          {currentLabel}
        </Text>
        <Text style={styles.chevron}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Button type</Text>
            {(Object.keys(kinds) as ButtonKind[]).map((kindKey) => {
              const active = kindKey === value
              return (
                <TouchableOpacity
                  key={kindKey}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => {
                    onChange(kindKey)
                    setOpen(false)
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {kinds[kindKey].label}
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

function ButtonsEditor({
  buttons,
  onChange,
}: {
  buttons: ButtonDraft[]
  onChange: (buttons: ButtonDraft[]) => void
}) {
  const set = (index: number, patch: Partial<ButtonDraft>) =>
    onChange(update(buttons, index, patch))

  return (
    <View style={styles.sectionStack}>
      <Text style={styles.label}>Buttons</Text>
      {buttons.map((button, index) => {
        const kind = kinds[button.name]
        const list = button.name === 'single_select'
        return (
          <View key={index} style={styles.subCard}>
            <View style={styles.buttonHeaderRow}>
              <ButtonKindPicker
                value={button.name}
                onChange={(name) => set(index, { name, value: '' })}
              />
              <TextInput
                style={[styles.input, styles.flexOne]}
                placeholder={list ? 'List button text' : 'Button text'}
                placeholderTextColor="#8696a0"
                value={button.text}
                onChangeText={(text) => set(index, { text })}
              />
              <TouchableOpacity
                style={[styles.iconBtn, buttons.length <= 1 && styles.btnDisabled]}
                disabled={buttons.length <= 1}
                onPress={() => onChange(buttons.filter((_, i) => i !== index))}
                activeOpacity={0.8}
              >
                <Text style={styles.iconBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.input}
              placeholder={
                list ? `${kind.field} (optional)` : `${kind.field} — ${kind.placeholder}`
              }
              placeholderTextColor="#8696a0"
              value={button.value}
              onChangeText={(value) => set(index, { value })}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType={button.name === 'cta_url' ? 'url' : 'default'}
            />

            {list ? (
              <View style={styles.rowsStack}>
                {button.rows.map((row, rowIndex) => (
                  <View key={rowIndex} style={styles.rowEditorGroup}>
                    <View style={styles.rowTopInputs}>
                      <TextInput
                        style={[styles.input, styles.monoInput, styles.rowIdInput]}
                        placeholder="Row ID"
                        placeholderTextColor="#8696a0"
                        value={row.id}
                        onChangeText={(id) =>
                          set(index, {
                            rows: update(button.rows, rowIndex, { id }),
                          })
                        }
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                      <TextInput
                        style={[styles.input, styles.flexOne]}
                        placeholder="Title"
                        placeholderTextColor="#8696a0"
                        value={row.title}
                        onChangeText={(title) =>
                          set(index, {
                            rows: update(button.rows, rowIndex, { title }),
                          })
                        }
                      />
                      <TouchableOpacity
                        style={[styles.iconBtn, button.rows.length <= 1 && styles.btnDisabled]}
                        disabled={button.rows.length <= 1}
                        onPress={() =>
                          set(index, { rows: button.rows.filter((_, i) => i !== rowIndex) })
                        }
                        activeOpacity={0.8}
                      >
                        <Text style={styles.iconBtnText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                    <TextInput
                      style={styles.input}
                      placeholder="Description (optional)"
                      placeholderTextColor="#8696a0"
                      value={row.description}
                      onChangeText={(description) =>
                        set(index, {
                          rows: update(button.rows, rowIndex, { description }),
                        })
                      }
                    />
                  </View>
                ))}

                <TouchableOpacity
                  style={styles.outlineSmallBtn}
                  onPress={() => set(index, { rows: [...button.rows, newRow()] })}
                  activeOpacity={0.8}
                >
                  <Text style={styles.outlineSmallBtnText}>+ Add row</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        )
      })}

      <TouchableOpacity
        style={[styles.outlineSmallBtn, buttons.length >= MAX_BUTTONS && styles.btnDisabled]}
        disabled={buttons.length >= MAX_BUTTONS}
        onPress={() => onChange([...buttons, newButton()])}
        activeOpacity={0.8}
      >
        <Text style={styles.outlineSmallBtnText}>+ Add button</Text>
      </TouchableOpacity>
    </View>
  )
}

function CardsEditor({
  cards,
  onChange,
  onPickCardImage,
  onFeedback,
}: {
  cards: CardDraft[]
  onChange: Dispatch<SetStateAction<CardDraft[]>>
  onPickCardImage?: PickCardImageHandler
  onFeedback?: FeedbackHandler
}) {
  const set = (index: number, patch: Partial<CardDraft>) => onChange(update(cards, index, patch))

  const handlePickImage = async (key: number, index: number) => {
    if (!onPickCardImage) return
    const patchCard = (patch: Partial<CardDraft>) =>
      onChange((prev) => prev.map((card) => (card.key === key ? { ...card, ...patch } : card)))
    const setImage = (image?: string, imageLabel?: string) =>
      patchCard({ image, imageLabel, reading: false })
    const reject = (message: string) => {
      setImage(undefined, undefined)
      onFeedback?.(message, 'error')
    }

    patchCard({ reading: true })
    try {
      const picked = await onPickCardImage(key, index)
      if (!picked) {
        setImage(undefined, undefined)
        return
      }
      if (
        picked.mimeType &&
        picked.mimeType !== 'image/jpeg' &&
        picked.mimeType !== 'image/png'
      ) {
        return reject('Card images must be JPEG or PNG')
      }
      if (typeof picked.size === 'number' && picked.size > MAX_CARD_IMAGE_BYTES) {
        return reject('Card images must be 2 MB or smaller')
      }
      const rawBase64 = picked.base64.includes(',')
        ? (picked.base64.split(',')[1] ?? '')
        : picked.base64
      if (!rawBase64) {
        return reject("Couldn't read that image")
      }
      setImage(rawBase64, picked.label || 'Selected image')
    } catch {
      reject("Couldn't read that image")
    }
  }

  return (
    <View style={styles.sectionStack}>
      {cards.map((card, index) => (
        <View key={card.key} style={styles.cardBox}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Card {index + 1}</Text>
            <TouchableOpacity
              style={[styles.iconBtn, cards.length <= 2 && styles.btnDisabled]}
              disabled={cards.length <= 2}
              onPress={() => onChange(cards.filter((_, i) => i !== index))}
              activeOpacity={0.8}
            >
              <Text style={styles.iconBtnText}>✕</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Image (optional, JPEG/PNG up to 2 MB)</Text>
            <View style={styles.pickerRow}>
              <TouchableOpacity
                style={[
                  styles.secondaryBtn,
                  (!onPickCardImage || card.reading) && styles.btnDisabled,
                ]}
                disabled={!onPickCardImage || card.reading}
                onPress={() => void handlePickImage(card.key, index)}
                activeOpacity={0.8}
              >
                {card.reading ? (
                  <ActivityIndicator size="small" color="#25d366" />
                ) : (
                  <Text style={styles.secondaryBtnText}>Choose card image</Text>
                )}
              </TouchableOpacity>

              {card.image ? (
                <TouchableOpacity
                  style={styles.clearBtn}
                  disabled={card.reading}
                  onPress={() => set(index, { image: undefined, imageLabel: undefined })}
                  activeOpacity={0.8}
                >
                  <Text style={styles.clearBtnText}>Remove image</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            {card.imageLabel ? (
              <Text style={styles.fileHint} numberOfLines={1} ellipsizeMode="middle">
                {card.imageLabel}
              </Text>
            ) : null}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Title (optional)"
            placeholderTextColor="#8696a0"
            maxLength={256}
            value={card.title}
            onChangeText={(title) => set(index, { title })}
          />

          <TextInput
            style={[styles.input, styles.multilineInput]}
            placeholder="Body"
            placeholderTextColor="#8696a0"
            multiline
            numberOfLines={2}
            maxLength={4096}
            value={card.body}
            onChangeText={(body) => set(index, { body })}
          />

          <TextInput
            style={styles.input}
            placeholder="Footer (optional)"
            placeholderTextColor="#8696a0"
            maxLength={256}
            value={card.footer}
            onChangeText={(footer) => set(index, { footer })}
          />

          <ButtonsEditor buttons={card.buttons} onChange={(buttons) => set(index, { buttons })} />
        </View>
      ))}

      <TouchableOpacity
        style={[styles.outlineSmallBtn, cards.length >= MAX_CARDS && styles.btnDisabled]}
        disabled={cards.length >= MAX_CARDS}
        onPress={() => onChange([...cards, newCard()])}
        activeOpacity={0.8}
      >
        <Text style={styles.outlineSmallBtnText}>+ Add card</Text>
      </TouchableOpacity>
    </View>
  )
}

export function SendInteractiveForm({
  onPickCardImage,
  onInspectRequest,
  onFeedback,
}: {
  onPickCardImage?: PickCardImageHandler
  onInspectRequest?: (request: ReturnType<typeof interactiveRequest>) => void
  onFeedback?: FeedbackHandler
}) {
  const jid = useRecipientJid()
  const [mode, setMode] = useState<Mode>('buttons')
  const [modeModalOpen, setModeModalOpen] = useState(false)
  const [body, setBody] = useState('')
  const [footer, setFooter] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const [buttons, setButtons] = useState<ButtonDraft[]>(() => [newButton()])
  const [cards, setCards] = useState<CardDraft[]>(() => [newCard(), newCard()])

  const mutation = useActionMutation(sendInteractive, {
    successMessage: 'Interactive message sent',
    onSuccess: () => {
      setBody('')
      setFooter('')
      setValidationError(null)
      setButtons([newButton()])
      setCards([newCard(), newCard()])
    },
  })

  const payload: InteractivePayload = {
    phone: jid,
    body,
    footer: footer || undefined,
    buttons:
      mode === 'buttons'
        ? buttons.map(toButton)
        : mode === 'location'
          ? [{ name: 'send_location', params: {} }]
          : undefined,
    cards:
      mode === 'carousel'
        ? cards.map((card) => ({
            image_base64: card.image,
            title: card.title || undefined,
            body: card.body,
            footer: card.footer || undefined,
            buttons: card.buttons.map(toButton),
          }))
        : undefined,
  }

  const request = interactiveRequest(payload)
  const isReadingCard = mode === 'carousel' && cards.some((card) => card.reading)
  const isDisabled = !jid || isReadingCard

  const onSubmit = () => {
    if (mutation.isPending || isDisabled) return
    if (!body.trim()) {
      setValidationError('Enter a message body.')
      return
    }
    if (mode === 'carousel' && cards.some((card) => !card.body.trim())) {
      setValidationError('Each carousel card requires body text.')
      return
    }
    setValidationError(null)
    mutation.mutate(payload)
  }

  return (
    <View style={styles.container}>
      <Text style={styles.helperNote}>
        Experimental: sent immediately (no scheduling), and WhatsApp clients may not render every
        button type.
      </Text>

      <View style={styles.field}>
        <Text style={styles.label}>Style</Text>
        <TouchableOpacity
          style={styles.selectTrigger}
          onPress={() => setModeModalOpen(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.selectText} numberOfLines={1} ellipsizeMode="tail">
            {modeLabels[mode]}
          </Text>
          <Text style={styles.chevron}>▾</Text>
        </TouchableOpacity>
        <Text style={styles.helperNote}>{modeDescriptions[mode]}</Text>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Body</Text>
        <TextInput
          style={[styles.input, styles.multilineInput]}
          placeholder="Message body..."
          placeholderTextColor="#8696a0"
          multiline
          numberOfLines={3}
          maxLength={4096}
          value={body}
          onChangeText={(text) => {
            setBody(text)
            if (validationError) setValidationError(null)
          }}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Footer (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Optional footer..."
          placeholderTextColor="#8696a0"
          maxLength={256}
          value={footer}
          onChangeText={setFooter}
        />
      </View>

      {mode === 'buttons' ? <ButtonsEditor buttons={buttons} onChange={setButtons} /> : null}

      {mode === 'carousel' ? (
        <CardsEditor
          cards={cards}
          onChange={setCards}
          onPickCardImage={onPickCardImage}
          onFeedback={onFeedback}
        />
      ) : null}

      {validationError ? <Text style={styles.errorText}>{validationError}</Text> : null}

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.submitBtn, (mutation.isPending || isDisabled) && styles.btnDisabled]}
          disabled={mutation.isPending || isDisabled}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.submitBtnText}>Send interactive</Text>
        </TouchableOpacity>

        {onInspectRequest ? (
          <TouchableOpacity
            style={[styles.inspectBtn, isDisabled && styles.btnDisabled]}
            disabled={isDisabled}
            onPress={() => onInspectRequest(request)}
            activeOpacity={0.8}
          >
            <Text style={styles.inspectBtnText}>Request</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {mutation.data ? (
        <ScrollView horizontal style={styles.resultBox}>
          <Text style={styles.resultText} selectable>
            {JSON.stringify(mutation.data, null, 2)}
          </Text>
        </ScrollView>
      ) : null}

      <Modal
        visible={modeModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModeModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setModeModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Interactive style</Text>
            {(['buttons', 'location', 'carousel'] as Mode[]).map((item) => {
              const active = item === mode
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.optionRow, active && styles.optionRowActive]}
                  onPress={() => {
                    setMode(item)
                    setModeModalOpen(false)
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.optionText, active && styles.optionTextActive]}>
                    {modeLabels[item]}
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
  container: {
    flexDirection: 'column',
    gap: 14,
  },
  sectionStack: {
    flexDirection: 'column',
    gap: 10,
  },
  field: {
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  helperNote: {
    fontSize: 12,
    lineHeight: 17,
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
  multilineInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  monoInput: {
    fontFamily: 'monospace',
  },
  flexOne: {
    flex: 1,
  },
  subCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 10,
  },
  cardBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 14,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  buttonHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kindBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: 122,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 9,
    gap: 4,
  },
  kindBtnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e9edef',
  },
  rowsStack: {
    flexDirection: 'column',
    gap: 10,
    paddingTop: 4,
  },
  rowEditorGroup: {
    gap: 8,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
  },
  rowTopInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowIdInput: {
    width: 96,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  secondaryBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  clearBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.4)',
    backgroundColor: 'rgba(241, 92, 109, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#f15c6d',
  },
  fileHint: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  outlineSmallBtn: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  outlineSmallBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#25d366',
  },
  errorText: {
    fontSize: 12.5,
    color: '#f15c6d',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  inspectBtn: {
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  inspectBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  resultBox: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
    maxHeight: 220,
  },
  resultText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#e9edef',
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
  btnDisabled: {
    opacity: 0.45,
  },
})

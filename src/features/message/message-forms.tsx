import { useState, type ReactNode } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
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
} from '../../api/message'
import { exec, type ApiRequest } from '../../api/request'
import type { SendResult } from '../../api/send'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid } from '../../stores/recipient'
import { ScheduleFields } from '../send/schedule-fields'
import { useScheduleDraft } from '../send/use-schedule-draft'

export interface MessageActionProps {
  messageId: string
  onInspectRequest?: (request: ApiRequest) => void
}

/** Shared shell: submit + optional request inspector + result. Recipient and message ID come from the workspace. */
function MessageActionForm({
  messageId,
  submitLabel,
  successMessage,
  request,
  children,
  extraValid = true,
  onSuccess,
  onInspectRequest,
}: MessageActionProps & {
  submitLabel: string
  successMessage: string
  request: (messageId: string, phone: string) => ApiRequest
  children?: ReactNode
  extraValid?: boolean
  onSuccess?: () => void
}) {
  const jid = useRecipientJid()
  const trimmedId = messageId.trim()
  const isDisabled = !trimmedId || !jid || !extraValid

  const mutation = useActionMutation(
    (vars: { messageId: string; phone: string }) =>
      // Some actions answer without results; only a scheduled forward carries a schedule.
      exec<SendResult | undefined>(request(vars.messageId, vars.phone)),
    { successMessage: (r) => (r?.schedule_id ? r.status : successMessage), onSuccess },
  )

  const currentRequest = request(trimmedId, jid)

  const onSubmit = () => {
    if (mutation.isPending || isDisabled) return
    mutation.mutate({ messageId: trimmedId, phone: jid })
  }

  return (
    <View style={styles.container}>
      {children}

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.submitBtn, (mutation.isPending || isDisabled) && styles.btnDisabled]}
          disabled={mutation.isPending || isDisabled}
          onPress={onSubmit}
          activeOpacity={0.8}
        >
          {mutation.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
          <Text style={styles.submitBtnText}>{submitLabel}</Text>
        </TouchableOpacity>

        {onInspectRequest ? (
          <TouchableOpacity
            style={[styles.inspectBtn, isDisabled && styles.btnDisabled]}
            disabled={isDisabled}
            onPress={() => onInspectRequest(currentRequest)}
            activeOpacity={0.8}
          >
            <Text style={styles.inspectBtnText}>Request</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {mutation.isSuccess ? (
        <ScrollView horizontal style={styles.resultBox}>
          <Text style={styles.resultText} selectable>
            {JSON.stringify(
              mutation.data?.schedule_id ? mutation.data : { status: successMessage },
              null,
              2,
            )}
          </Text>
        </ScrollView>
      ) : null}
    </View>
  )
}

export function ReactForm({ messageId, onInspectRequest }: MessageActionProps) {
  const [emoji, setEmoji] = useState('')
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel="Send reaction"
      successMessage="Reaction sent"
      extraValid={emoji.trim().length > 0}
      request={(id, phone) => reactRequest(id, { phone, emoji })}
    >
      <View style={styles.field}>
        <Text style={styles.label}>Emoji</Text>
        <TextInput
          style={styles.input}
          value={emoji}
          onChangeText={setEmoji}
          placeholder="👍 (empty removes the reaction)"
          placeholderTextColor="#8696a0"
        />
      </View>
    </MessageActionForm>
  )
}

export function UpdateForm({ messageId, onInspectRequest }: MessageActionProps) {
  const [message, setMessage] = useState('')
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel="Update message"
      successMessage="Message updated"
      extraValid={message.trim().length > 0}
      request={(id, phone) => updateRequest(id, { phone, message })}
    >
      <View style={styles.field}>
        <Text style={styles.label}>New text</Text>
        <TextInput
          style={[styles.input, styles.textarea]}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
          value={message}
          onChangeText={setMessage}
          placeholder="Enter updated message..."
          placeholderTextColor="#8696a0"
        />
      </View>
    </MessageActionForm>
  )
}

export function DeleteForm({ messageId, onInspectRequest }: MessageActionProps) {
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel="Delete for everyone"
      successMessage="Message deleted"
      request={(id, phone) => deleteRequest(id, { phone })}
    />
  )
}

export function RevokeForm({ messageId, onInspectRequest }: MessageActionProps) {
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel="Revoke message"
      successMessage="Message revoked"
      request={(id, phone) => revokeRequest(id, { phone })}
    />
  )
}

export function ReadForm({ messageId, onInspectRequest }: MessageActionProps) {
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel="Mark as read"
      successMessage="Marked as read"
      request={(id, phone) => readRequest(id, { phone })}
    />
  )
}

export function PlayedForm({ messageId, onInspectRequest }: MessageActionProps) {
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel="Mark as played"
      successMessage="Played receipt sent"
      request={(id, phone) => playedRequest(id, { phone })}
    />
  )
}

export function StarForm({ messageId, onInspectRequest }: MessageActionProps) {
  const [starred, setStarred] = useState(true)
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel={starred ? 'Star message' : 'Unstar message'}
      successMessage={starred ? 'Message starred' : 'Message unstarred'}
      request={(id, phone) => (starred ? starRequest(id, { phone }) : unstarRequest(id, { phone }))}
    >
      <View style={styles.segmentedRow}>
        <TouchableOpacity
          style={[styles.segmentBtn, starred && styles.segmentBtnActive]}
          onPress={() => setStarred(true)}
          activeOpacity={0.8}
        >
          <Text style={[styles.segmentText, starred && styles.segmentTextActive]}>Star</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, !starred && styles.segmentBtnActive]}
          onPress={() => setStarred(false)}
          activeOpacity={0.8}
        >
          <Text style={[styles.segmentText, !starred && styles.segmentTextActive]}>Unstar</Text>
        </TouchableOpacity>
      </View>
    </MessageActionForm>
  )
}

export function ForwardForm({ messageId, onInspectRequest }: MessageActionProps) {
  const [reupload, setReupload] = useState(false)
  const { draft, patch, reset } = useScheduleDraft()
  return (
    <MessageActionForm
      messageId={messageId}
      onInspectRequest={onInspectRequest}
      submitLabel="Forward message"
      successMessage="Message forwarded"
      onSuccess={reset}
      request={(id, phone) => forwardRequest(id, { phone, force_reupload: reupload, ...draft })}
    >
      <View style={styles.switchRow}>
        <Switch
          value={reupload}
          onValueChange={setReupload}
          trackColor={{ false: '#2a3942', true: '#128c7e' }}
          thumbColor={reupload ? '#25d366' : '#8696a0'}
        />
        <Text style={styles.switchLabel}>Force re-upload media</Text>
      </View>
      <ScheduleFields draft={draft} patch={patch} />
    </MessageActionForm>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 14,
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
  textarea: {
    minHeight: 80,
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
  segmentedRow: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 3,
    gap: 4,
  },
  segmentBtn: {
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  segmentBtnActive: {
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#25d366',
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8696a0',
  },
  segmentTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  switchLabel: {
    flex: 1,
    fontSize: 13,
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
  btnDisabled: {
    opacity: 0.45,
  },
})

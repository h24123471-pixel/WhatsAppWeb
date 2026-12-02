import { useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { getNewsletterInfo } from '../../api/newsletter'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { ChannelSummary, FollowButton } from './channel-summary'

export function ChannelLookupForm() {
  const [value, setValue] = useState('')
  const lookup = useActionMutation(getNewsletterInfo, { successMessage: 'Channel found' })

  const trimmed = value.trim()
  const isDisabled = lookup.isPending || !trimmed

  const onSubmit = () => {
    if (isDisabled) return
    // A bare numeric id is a newsletter JID without its server; anything else is an invite.
    const id = /^\d+(@newsletter)?$/.test(trimmed) ? trimmed.replace(/@newsletter$/, '') : ''
    lookup.mutate(id ? { newsletter_id: `${id}@newsletter` } : { invite: trimmed })
  }

  const channel = lookup.data
  const description = channel?.thread_metadata?.description?.text
  const invite = channel?.thread_metadata?.invite

  return (
    <View style={styles.container}>
      <View style={styles.field}>
        <Text style={styles.label}>Newsletter ID or invite link</Text>
        <TextInput
          style={styles.input}
          placeholder="120363024512399999@newsletter or https://whatsapp.com/channel/..."
          placeholderTextColor="#8696a0"
          value={value}
          onChangeText={setValue}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {lookup.isPending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
        <Text style={styles.buttonText}>Look up</Text>
      </TouchableOpacity>

      {channel ? (
        <View style={styles.resultCard}>
          <View style={styles.resultTopRow}>
            <View style={styles.summaryWrap}>
              <ChannelSummary channel={channel} />
            </View>
            <FollowButton newsletterId={channel.id} />
          </View>

          {description ? <Text style={styles.descriptionText}>{description}</Text> : null}

          {invite ? (
            <View style={styles.inviteBox}>
              <Text style={styles.inviteText} selectable numberOfLines={1} ellipsizeMode="tail">
                {`https://whatsapp.com/channel/${invite}`}
              </Text>
            </View>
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
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  resultCard: {
    flexDirection: 'column',
    gap: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 14,
  },
  resultTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  summaryWrap: {
    flex: 1,
  },
  descriptionText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#e9edef',
  },
  inviteBox: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  inviteText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#25d366',
  },
})

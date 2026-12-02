import { useState } from 'react'
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { getUserAvatar } from '../../api/user'
import { useActionMutation } from '../../hooks/use-action-mutation'
import { useRecipientJid, useRecipientStore } from '../../stores/recipient'

export function AvatarForm() {
  const jid = useRecipientJid()
  const isGroup = useRecipientStore((state) => state.recipient.type === 'group')
  const [isPreview, setIsPreview] = useState(false)
  const [isCommunity, setIsCommunity] = useState(false)

  const mutation = useActionMutation(getUserAvatar, { successMessage: 'Avatar fetched' })

  const onSubmit = () => {
    if (!jid || mutation.isPending) return
    mutation.mutate({
      phone: jid,
      is_preview: isPreview,
      is_community: isGroup && isCommunity,
    })
  }

  const isDisabled = mutation.isPending || !jid

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Switch
          value={isPreview}
          onValueChange={setIsPreview}
          trackColor={{ false: '#2a3942', true: '#128c7e' }}
          thumbColor={isPreview ? '#25d366' : '#8696a0'}
        />
        <Text style={styles.label}>Preview (smaller image)</Text>
      </View>

      {isGroup && (
        <View style={styles.row}>
          <Switch
            value={isCommunity}
            onValueChange={setIsCommunity}
            trackColor={{ false: '#2a3942', true: '#128c7e' }}
            thumbColor={isCommunity ? '#25d366' : '#8696a0'}
          />
          <Text style={styles.label}>Community group</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.button, isDisabled && styles.buttonDisabled]}
        onPress={onSubmit}
        disabled={isDisabled}
        activeOpacity={0.8}
      >
        {mutation.isPending && <ActivityIndicator size="small" color="#0b141a" />}
        <Text style={styles.buttonText}>Fetch avatar</Text>
      </TouchableOpacity>

      {mutation.data?.url ? (
        <Image
          source={{ uri: mutation.data.url }}
          accessibilityLabel="Profile"
          style={styles.avatar}
          resizeMode="cover"
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    fontSize: 14,
    color: '#e9edef',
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
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  avatar: {
    width: 220,
    height: 220,
    alignSelf: 'flex-start',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
})

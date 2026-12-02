import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import { WhatsAppBottomNav } from '../components/shared/whatsapp-bottom-nav'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useDevices } from '../hooks/use-devices'

function ProfileAvatar({ deviceId }: { deviceId: string }) {
  const { data: devices } = useDevices()
  const device = devices?.find((item) => item.id === deviceId)
  const avatar = useDeviceAvatar(device)
  const initial = (device?.display_name || device?.jid || 'W').trim().slice(0, 1).toUpperCase()

  return (
    <View style={styles.profileAvatar}>
      {avatar.data?.url ? (
        <Image
          source={{ uri: avatar.data.url }}
          style={styles.profileAvatarImage}
          resizeMode="cover"
        />
      ) : (
        <Text style={styles.profileAvatarText}>{initial}</Text>
      )}
    </View>
  )
}

export default function CommunitiesPage() {
  const device = useSelectedDevice()

  if (!device) {
    return (
      <ScrollView style={styles.screenRoot} contentContainerStyle={styles.guardContent}>
        <DeviceGuard />
      </ScrollView>
    )
  }

  return (
    <View style={styles.screenRoot}>
      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerCard}>
          <Text style={styles.brandTitle}>{'Whatsapp\nCommunities'}</Text>
          <ProfileAvatar deviceId={device} />
        </View>

        <View style={styles.bodyCard}>
          <Text style={styles.placeholderText}>No communities yet</Text>
        </View>
      </ScrollView>

      <WhatsAppBottomNav activeTab="communities" />
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 14,
  },
  guardContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  headerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
    color: '#e9edef',
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#202c33',
    borderWidth: 1.5,
    borderColor: '#25d366',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  profileAvatarImage: {
    width: '100%',
    height: '100%',
  },
  profileAvatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#25d366',
  },
  bodyCard: {
    flex: 1,
    minHeight: 240,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  placeholderText: {
    fontSize: 13.5,
    color: '#8696a0',
  },
})

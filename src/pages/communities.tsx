import { Image, ScrollView, StyleSheet, Text, View } from 'react-native'
import type { AppRoute } from '../app'
import { SplitScreenShell } from '../components/shared/split-screen-shell'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useDevices } from '../hooks/use-devices'

interface CommunitiesPageProps {
  onBack?: () => void
  onNavigate?: (route: AppRoute) => void
  onNavigateTab?: (tab: WhatsAppNavTab) => void
}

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

export default function CommunitiesPage({
  onBack,
  onNavigate,
  onNavigateTab,
}: CommunitiesPageProps) {
  const device = useSelectedDevice()

  if (!device) {
    return (
      <ScrollView style={styles.screenRoot} contentContainerStyle={styles.guardContent}>
        <DeviceGuard />
      </ScrollView>
    )
  }

  const handleSelectTab = (tab: WhatsAppNavTab) => {
    if (onNavigateTab) {
      onNavigateTab(tab)
      return
    }
    onNavigate?.(tab)
  }

  const leftHeader = (
    <View style={styles.headerBar}>
      <Text style={styles.brandTitle} numberOfLines={2}>
        {'Whatsapp\nCommunities'}
      </Text>
      <ProfileAvatar deviceId={device} />
    </View>
  )

  const leftBody = (
    <ScrollView
      style={styles.leftScroll}
      contentContainerStyle={styles.leftScrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
    >
      <View style={styles.leftCard}>
        <Text style={styles.leftCardTitle} numberOfLines={1}>
          Communities
        </Text>
        <Text style={styles.leftCardSub} numberOfLines={2}>
          No communities synced yet
        </Text>
      </View>
    </ScrollView>
  )

  const rightContent = (
    <View style={styles.emptyDetail}>
      <Text style={styles.placeholderText}>No communities yet</Text>
    </View>
  )

  return (
    <SplitScreenShell
      leftHeader={leftHeader}
      leftBody={leftBody}
      leftBottomNav={
        <WhatsAppBottomNav
          activeTab="communities"
          onSelectTab={handleSelectTab}
        />
      }
      rightContent={rightContent}
    />
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  guardContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
    color: '#e9edef',
    flexShrink: 1,
  },
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
    fontSize: 15,
    fontWeight: '700',
    color: '#25d366',
  },
  leftScroll: {
    flex: 1,
    minHeight: 0,
  },
  leftScrollContent: {
    paddingBottom: 6,
  },
  leftCard: {
    backgroundColor: '#111b21',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    padding: 12,
    gap: 4,
  },
  leftCardTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#e9edef',
  },
  leftCardSub: {
    fontSize: 12,
    color: '#8696a0',
  },
  emptyDetail: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  placeholderText: {
    fontSize: 13.5,
    color: '#8696a0',
    textAlign: 'center',
  },
})

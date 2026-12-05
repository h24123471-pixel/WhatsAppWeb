import { useState } from 'react'
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { WhatsAppBottomNav, type WhatsAppNavTab } from '../components/shared/whatsapp-bottom-nav'
import { CallRejectForm } from '../features/call/call-reject-form'
import { DeviceGuard, useSelectedDevice } from '../hooks/use-device-guard'
import { useDeviceAvatar } from '../hooks/use-device-avatar'
import { useDevices } from '../hooks/use-devices'

interface CallsPageProps {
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

export default function CallsPage({ onNavigateTab }: CallsPageProps) {
  const device = useSelectedDevice()
  const [showDetailPane, setShowDetailPane] = useState(true)

  if (!device) {
    return (
      <View style={styles.screenRoot}>
        <ScrollView style={styles.scrollArea} contentContainerStyle={styles.guardContent}>
          <DeviceGuard />
        </ScrollView>
        <WhatsAppBottomNav
          activeTab="calls"
          onSelectTab={(tab) => onNavigateTab?.(tab)}
        />
      </View>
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
          <Text style={styles.brandTitle}>{'Whatsapp\nCalls'}</Text>
          <ProfileAvatar deviceId={device} />
        </View>

        <View style={styles.infoCard}>
          <View style={styles.controlBanner}>
            <View style={styles.bannerIconCircle}>
              <Text style={styles.bannerIconGlyph}>📵</Text>
            </View>
            <View style={styles.bannerTextCol}>
              <Text style={styles.bannerTitle} numberOfLines={1}>
                Call Controls
              </Text>
              <Text style={styles.bannerSub} numberOfLines={1}>
                Reject incoming calls by JID & Call ID
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.openFormBtn, showDetailPane && styles.openFormBtnActive]}
            onPress={() => setShowDetailPane((prev) => !prev)}
            activeOpacity={0.75}
            accessibilityRole="button"
          >
            <Text style={[styles.openFormBtnText, showDetailPane && styles.openFormBtnTextActive]}>
              {showDetailPane ? 'Hide Reject Call Form' : 'Open Reject Call Form'}
            </Text>
          </TouchableOpacity>
        </View>

        {showDetailPane ? (
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailTitle}>Reject Incoming Call</Text>
            </View>
            <View style={styles.detailBody}>
              <CallRejectForm />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <WhatsAppBottomNav
        activeTab="calls"
        onSelectTab={(tab) => onNavigateTab?.(tab)}
      />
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
  infoCard: {
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    padding: 14,
    gap: 12,
  },
  controlBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    backgroundColor: '#202c33',
    padding: 12,
  },
  bannerIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerIconGlyph: {
    fontSize: 18,
  },
  bannerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  bannerSub: {
    fontSize: 12,
    color: '#8696a0',
  },
  openFormBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: 'flex-start',
  },
  openFormBtnActive: {
    borderColor: '#25d366',
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
  },
  openFormBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  openFormBtnTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  detailCard: {
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  detailHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#111b21',
  },
  detailTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
  },
  detailBody: {
    padding: 16,
    backgroundColor: '#0b141a',
  },
})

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
      <View style={styles.guardRoot}>
        <DeviceGuard />
      </View>
    )
  }

  return (
    <View style={styles.screenRoot}>
      <View style={styles.splitRow}>
        {/* KUSHOTO: Header fixed juu, controls zinascroll katikati, BottomNav fixed chini */}
        <View style={styles.leftPane}>
          <View style={styles.listCard}>
            <View style={styles.headerBar}>
              <Text style={styles.brandTitle} numberOfLines={2}>
                {'Whatsapp\nCalls'}
              </Text>
              <ProfileAvatar deviceId={device} />
            </View>

            <View style={styles.listBody}>
              <ScrollView
                style={styles.controlsScroll}
                contentContainerStyle={styles.controlsScrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
              >
                <View style={styles.infoCard}>
                  <View style={styles.controlBanner}>
                    <View style={styles.bannerIconCircle}>
                      <Text style={styles.bannerIconGlyph}>📵</Text>
                    </View>
                    <View style={styles.bannerTextCol}>
                      <Text style={styles.bannerTitle} numberOfLines={1}>
                        Call Controls
                      </Text>
                      <Text style={styles.bannerSub} numberOfLines={2}>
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
                    <Text
                      style={[styles.openFormBtnText, showDetailPane && styles.openFormBtnTextActive]}
                      numberOfLines={1}
                    >
                      {showDetailPane ? 'Hide Reject Form' : 'Open Reject Form'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>

          <View style={styles.leftBottomNavWrap}>
            <WhatsAppBottomNav
              activeTab="calls"
              onSelectTab={(tab) => onNavigateTab?.(tab)}
            />
          </View>
        </View>

        {/* KULIA: Pane ya CallRejectForm imefungwa ndani ya frame */}
        <View style={styles.rightPane}>
          <View style={styles.detailCard}>
            {showDetailPane ? (
              <>
                <View style={styles.detailHeader}>
                  <Text style={styles.detailTitle} numberOfLines={1}>
                    Reject Incoming Call
                  </Text>
                </View>
                <ScrollView
                  style={styles.detailScroll}
                  contentContainerStyle={styles.detailBody}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                >
                  <CallRejectForm />
                </ScrollView>
              </>
            ) : (
              <View style={styles.emptyDetail}>
                <Text style={styles.emptyDetailText}>
                  Open the reject call form from the left panel
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
  },
  guardRoot: {
    flex: 1,
    backgroundColor: '#0b141a',
    paddingHorizontal: 14,
    paddingVertical: 24,
  },
  splitRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 10,
  },
  leftPane: {
    width: '44%',
    minWidth: 165,
    gap: 8,
  },
  listCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: '#111b21',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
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
  listBody: {
    flex: 1,
    minHeight: 0,
    padding: 8,
    backgroundColor: '#0b141a',
  },
  controlsScroll: {
    flex: 1,
    minHeight: 0,
  },
  controlsScrollContent: {
    paddingBottom: 6,
  },
  infoCard: {
    backgroundColor: '#111b21',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    padding: 10,
    gap: 10,
  },
  controlBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    backgroundColor: '#202c33',
    padding: 10,
  },
  bannerIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(37, 211, 102, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerIconGlyph: {
    fontSize: 15,
  },
  bannerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e9edef',
  },
  bannerSub: {
    fontSize: 11.5,
    color: '#8696a0',
  },
  openFormBtn: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 9,
    alignItems: 'flex-start',
  },
  openFormBtnActive: {
    borderColor: '#25d366',
    backgroundColor: 'rgba(37, 211, 102, 0.12)',
  },
  openFormBtnText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#e9edef',
  },
  openFormBtnTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  leftBottomNavWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
  },
  rightPane: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  detailCard: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#111b21',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    overflow: 'hidden',
  },
  detailHeader: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#111b21',
  },
  detailTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#e9edef',
  },
  detailScroll: {
    flex: 1,
    minHeight: 0,
  },
  detailBody: {
    padding: 14,
    backgroundColor: '#0b141a',
    flexGrow: 1,
  },
  emptyDetail: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  emptyDetailText: {
    fontSize: 12.5,
    color: '#8696a0',
    textAlign: 'center',
  },
})

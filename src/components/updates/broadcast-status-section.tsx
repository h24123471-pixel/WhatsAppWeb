import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { formatStatusTime, type StatusEntry } from '../../features/update/status-helpers'
import { useBroadcastStatuses } from '../../hooks/use-broadcast-statuses'
import { PersonAvatar } from '../ui/update/PersonAvatar'
import { StatusViewerModal } from '../ui/update/StatusViewerModal'

export type { StatusEntry } from '../../features/update/status-helpers'
export { PersonAvatar } from '../ui/update/PersonAvatar'

export interface BroadcastStatusSectionProps {
  deviceId: string
  onSelectStatus?: (entry: StatusEntry) => void
}

export function BroadcastStatusSection({
  deviceId,
  onSelectStatus,
}: BroadcastStatusSectionProps) {
  const {
    isLoading,
    statusEntries,
    visibleStatusEntries,
    activeStatusEntry,
    selectedStatusJid,
    setSelectedStatusJid,
    showAllStatuses,
    setShowAllStatuses,
    hasExtraStatuses,
    extraStatusCount,
  } = useBroadcastStatuses(deviceId)

  return (
    <View style={styles.sectionRoot}>
      <Text style={styles.sectionLabel}>Status</Text>

      {isLoading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#25d366" />
        </View>
      ) : statusEntries.length === 0 ? (
        <Text style={styles.emptyText}>No status@broadcast updates yet.</Text>
      ) : (
        <>
          {visibleStatusEntries.map((entry) => {
            const isSelected =
              activeStatusEntry?.senderJid.toLowerCase() ===
              entry.senderJid.toLowerCase()
            return (
              <TouchableOpacity
                key={entry.id}
                style={[styles.statusItem, isSelected && styles.statusItemActive]}
                onPress={() => {
                  setSelectedStatusJid(entry.senderJid)
                  onSelectStatus?.(entry)
                }}
                activeOpacity={0.75}
              >
                <PersonAvatar
                  jid={entry.senderJid}
                  name={entry.senderName}
                  deviceId={deviceId}
                  size={42}
                />
                <View style={styles.statusMeta}>
                  <Text style={styles.statusName} numberOfLines={1}>
                    {entry.senderName}
                  </Text>
                  <Text style={styles.statusTime} numberOfLines={1}>
                    {formatStatusTime(entry.timestamp, false)}
                  </Text>
                </View>
              </TouchableOpacity>
            )
          })}

          {hasExtraStatuses ? (
            <TouchableOpacity
              style={styles.toggleMoreBtn}
              onPress={() => setShowAllStatuses((prev) => !prev)}
              activeOpacity={0.75}
            >
              <Text style={styles.toggleMoreText}>
                {showAllStatuses ? 'View less' : `View ${extraStatusCount} more`}
              </Text>
            </TouchableOpacity>
          ) : null}
        </>
      )}

      {activeStatusEntry && selectedStatusJid ? (
        <StatusViewerModal
          key={`${deviceId}:${activeStatusEntry.senderJid}`}
          statusEntries={statusEntries}
          initialSenderJid={activeStatusEntry.senderJid}
          deviceId={deviceId}
          onClose={() => setSelectedStatusJid(null)}
          onChangeSender={(nextJid) => setSelectedStatusJid(nextJid)}
        />
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  sectionRoot: {
    flexDirection: 'column',
    gap: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  loadingRow: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: '#8696a0',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  statusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  statusItemActive: {
    backgroundColor: '#202c33',
  },
  statusMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  statusName: {
    fontSize: 14.5,
    fontWeight: '500',
    color: '#e9edef',
  },
  statusTime: {
    fontSize: 12,
    color: '#8696a0',
  },
  toggleMoreBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toggleMoreText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#25d366',
  },
})

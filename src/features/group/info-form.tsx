import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getGroupInfo, type GroupInfo } from '../../api/group'
import { toApiError } from '../../lib/api-error'
import { formatDate, formatDay, isZeroTime } from '../../lib/format'
import { usePrivateQuery } from '../../lib/private-query'

const DAY_SECONDS = 86_400
const HOUR_SECONDS = 3_600

/** WhatsApp offers 24h / 7d / 90d, but render whatever the API reports. */
function formatTimer(seconds: number): string {
  if (seconds >= DAY_SECONDS) {
    const days = Math.round(seconds / DAY_SECONDS)
    return `${days} day${days === 1 ? '' : 's'}`
  }
  if (seconds >= HOUR_SECONDS) {
    const hours = Math.round(seconds / HOUR_SECONDS)
    return `${hours} hour${hours === 1 ? '' : 's'}`
  }
  return `${seconds}s`
}

function memberAddLabel(mode: string | undefined): string {
  if (mode === 'admin_add') return 'Admins only'
  if (mode === 'all_member_add') return 'All participants'
  return mode || 'Unknown'
}

function addressingLabel(mode: string | undefined): string {
  if (mode === 'lid') return 'LID'
  if (mode === 'pn') return 'Phone number'
  return mode || 'Default'
}

/** Strip the @server suffix so the owner reads as a plain phone number. */
function shortId(jid: string): string {
  return jid.split('@')[0]
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  )
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statTile}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

function SettingRow({
  glyph,
  label,
  value,
  restricted,
  isLast = false,
}: {
  glyph: string
  label: string
  value: string
  restricted: boolean
  isLast?: boolean
}) {
  return (
    <View style={[styles.listRow, !isLast && styles.rowBorder]}>
      <Text style={styles.rowGlyph}>{glyph}</Text>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, restricted ? styles.restrictedValue : styles.mutedValue]}>
        {value}
      </Text>
    </View>
  )
}

function DetailRow({
  label,
  value,
  mono = false,
  isLast = false,
}: {
  label: string
  value: string
  mono?: boolean
  isLast?: boolean
}) {
  return (
    <View style={[styles.listRow, !isLast && styles.rowBorder]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text
        style={[styles.detailValue, mono && styles.monoText]}
        selectable={mono}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {value}
      </Text>
    </View>
  )
}

/** Rare states worth calling out; the everyday settings get their own rows. */
function flagBadges(info: GroupInfo) {
  const flags: { label: string; tone: 'danger' | 'accent' | 'neutral' }[] = []
  if (info.Suspended) flags.push({ label: 'Suspended', tone: 'danger' })
  if (info.IsParent) flags.push({ label: 'Community parent', tone: 'accent' })
  if (info.IsDefaultSubGroup) flags.push({ label: 'Community sub-group', tone: 'accent' })
  if (info.LinkedParentJID) flags.push({ label: 'Linked to a community', tone: 'neutral' })
  if (info.IsIncognito) flags.push({ label: 'Incognito', tone: 'neutral' })
  return flags
}

export function GroupOverview({ groupJid }: { groupJid: string }) {
  const [rawOpen, setRawOpen] = useState(false)
  const { data, isLoading, error } = usePrivateQuery({
    queryKey: ['group-info', groupJid],
    queryFn: () => getGroupInfo({ group_id: groupJid }),
    enabled: Boolean(groupJid),
  })

  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.skeletonLg} />
        <View style={styles.statsRow}>
          <View style={[styles.skeletonSm, styles.flex1]} />
          <View style={[styles.skeletonSm, styles.flex1]} />
        </View>
        <View style={styles.skeletonMd} />
      </View>
    )
  }

  if (error) {
    return <Text style={styles.errorText}>{toApiError(error).message}</Text>
  }

  if (!data) return null

  const participants = data.Participants ?? []
  const participantCount = participants.length || (data.ParticipantCount ?? 0)
  const adminCount = participants.filter((participant) => participant.IsAdmin).length
  const owner = data.OwnerPN || data.OwnerJID
  const timer = data.IsEphemeral && data.DisappearingTimer ? data.DisappearingTimer : 0
  const badges = flagBadges(data)

  return (
    <View style={styles.container}>
      <Section title="Topic">
        {data.Topic ? (
          <View style={styles.topicBox}>
            <Text style={styles.topicText}>{data.Topic}</Text>
            {data.TopicSetAt && !isZeroTime(data.TopicSetAt) ? (
              <Text style={styles.topicMeta}>Updated {formatDay(data.TopicSetAt)}</Text>
            ) : null}
          </View>
        ) : (
          <Text style={styles.mutedText}>No topic set.</Text>
        )}
      </Section>

      <View style={styles.statsRow}>
        <StatTile label="Participants" value={String(participantCount)} />
        {participants.length > 0 ? (
          <StatTile label="Admins" value={String(adminCount)} />
        ) : null}
      </View>

      {badges.length > 0 ? (
        <View style={styles.badgeRow}>
          {badges.map((flag) => (
            <View
              key={flag.label}
              style={[
                styles.badge,
                flag.tone === 'danger' && styles.badgeDanger,
                flag.tone === 'accent' && styles.badgeAccent,
                flag.tone === 'neutral' && styles.badgeNeutral,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  flag.tone === 'danger' && styles.badgeDangerText,
                  flag.tone === 'accent' && styles.badgeAccentText,
                  flag.tone === 'neutral' && styles.badgeNeutralText,
                ]}
              >
                {flag.label}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <Section title="Who can do what">
        <View style={styles.groupListCard}>
          <SettingRow
            glyph="💬"
            label="Send messages"
            value={data.IsAnnounce ? 'Admins only' : 'All participants'}
            restricted={Boolean(data.IsAnnounce)}
          />
          <SettingRow
            glyph="✎"
            label="Edit group info"
            value={data.IsLocked ? 'Admins only' : 'All participants'}
            restricted={Boolean(data.IsLocked)}
          />
          <SettingRow
            glyph="➕"
            label="Add participants"
            value={memberAddLabel(data.MemberAddMode)}
            restricted={data.MemberAddMode === 'admin_add'}
          />
          <SettingRow
            glyph="🚪"
            label="Join via invite link"
            value={data.IsJoinApprovalRequired ? 'Needs approval' : 'Open'}
            restricted={Boolean(data.IsJoinApprovalRequired)}
          />
          <SettingRow
            glyph="⏱"
            label="Disappearing messages"
            value={timer ? formatTimer(timer) : 'Off'}
            restricted={Boolean(timer)}
            isLast
          />
        </View>
      </Section>

      <Section title="Details">
        <View style={styles.groupListCard}>
          <DetailRow label="Owner" value={owner ? shortId(owner) : '—'} mono={Boolean(owner)} />
          <DetailRow
            label="Created"
            value={isZeroTime(data.GroupCreated) ? '—' : formatDate(data.GroupCreated)}
          />
          {data.NameSetAt && !isZeroTime(data.NameSetAt) ? (
            <DetailRow label="Name set" value={formatDay(data.NameSetAt)} />
          ) : null}
          <DetailRow label="Addressing mode" value={addressingLabel(data.AddressingMode)} />
          {data.CreatorCountryCode ? (
            <DetailRow label="Creator region" value={data.CreatorCountryCode} isLast />
          ) : null}
        </View>
      </Section>

      <View style={styles.rawCard}>
        <TouchableOpacity
          style={styles.rawHeader}
          onPress={() => setRawOpen((prev) => !prev)}
          activeOpacity={0.75}
        >
          <Text style={styles.rawChevron}>{rawOpen ? '▾' : '▸'}</Text>
          <Text style={styles.rawTitle}>Raw response</Text>
        </TouchableOpacity>
        {rawOpen ? (
          <ScrollView horizontal style={styles.rawBody}>
            <Text style={styles.rawCode} selectable>
              {JSON.stringify(data, null, 2)}
            </Text>
          </ScrollView>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 20,
  },
  flex1: {
    flex: 1,
  },
  section: {
    flexDirection: 'column',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#e9edef',
  },
  topicBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 6,
  },
  topicText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#e9edef',
  },
  topicMeta: {
    fontSize: 12,
    color: '#8696a0',
  },
  mutedText: {
    fontSize: 13,
    color: '#8696a0',
  },
  errorText: {
    fontSize: 13,
    color: '#f15c6d',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statTile: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 12,
    gap: 6,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: '#8696a0',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#25d366',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeAccent: {
    borderColor: 'rgba(37, 211, 102, 0.35)',
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
  },
  badgeAccentText: {
    color: '#25d366',
  },
  badgeNeutral: {
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
  },
  badgeNeutralText: {
    color: '#aebac1',
  },
  badgeDanger: {
    borderColor: 'rgba(241, 92, 109, 0.45)',
    backgroundColor: 'rgba(241, 92, 109, 0.14)',
  },
  badgeDangerText: {
    color: '#f15c6d',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  groupListCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
  },
  rowGlyph: {
    fontSize: 14,
    color: '#8696a0',
  },
  rowLabel: {
    flex: 1,
    fontSize: 13,
    color: '#e9edef',
  },
  rowValue: {
    fontSize: 13,
  },
  restrictedValue: {
    fontWeight: '600',
    color: '#25d366',
  },
  mutedValue: {
    color: '#8696a0',
  },
  detailLabel: {
    fontSize: 13,
    color: '#8696a0',
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13,
    color: '#e9edef',
  },
  monoText: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#25d366',
  },
  rawCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    overflow: 'hidden',
  },
  rawHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
  },
  rawChevron: {
    fontSize: 12,
    color: '#8696a0',
  },
  rawTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#aebac1',
  },
  rawBody: {
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    padding: 12,
    maxHeight: 240,
  },
  rawCode: {
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#aebac1',
  },
  skeletonLg: {
    height: 64,
    borderRadius: 10,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  skeletonSm: {
    height: 64,
    borderRadius: 10,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  skeletonMd: {
    height: 140,
    borderRadius: 10,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
})

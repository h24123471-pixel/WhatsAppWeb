import { useState, type ReactNode } from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import type { MyGroup } from '../../api/group'
import { GroupOverview } from './info-form'
import { InviteLinkForm } from './invite-link-form'
import { ParticipantRequests } from './participant-requests'
import { ParticipantsPanel } from './participants-panel'
import { SetAnnounceForm } from './set-announce-form'
import { SetLockedForm } from './set-locked-form'
import { SetNameForm } from './set-name-form'
import { SetPhotoForm } from './set-photo-form'
import { SetTopicForm } from './set-topic-form'

type GroupTab = 'overview' | 'participants' | 'settings'

function Separator() {
  return <View style={styles.separator} />
}

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  )
}

export function GroupDetailSheet({
  group,
  onOpenChange,
}: {
  group: MyGroup | null
  onOpenChange: (open: boolean) => void
}) {
  const [activeTab, setActiveTab] = useState<GroupTab>('overview')
  const groupJid = group?.JID ?? ''
  const visible = Boolean(group)

  const handleClose = () => {
    setActiveTab('overview')
    onOpenChange(false)
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.backdrop} onPress={handleClose}>
        <Pressable style={styles.sheetCard} onPress={() => {}}>
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
                {group?.Name || 'Group'}
              </Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={handleClose}
                activeOpacity={0.8}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.jidText} selectable numberOfLines={1} ellipsizeMode="tail">
              {groupJid}
            </Text>
          </View>

          {group ? (
            <>
              <View style={styles.tabBar}>
                {(
                  [
                    { key: 'overview', label: 'Overview' },
                    { key: 'participants', label: 'Participants' },
                    { key: 'settings', label: 'Settings' },
                  ] as const
                ).map((tab) => {
                  const selected = activeTab === tab.key
                  return (
                    <TouchableOpacity
                      key={tab.key}
                      style={[styles.tabTrigger, selected && styles.tabTriggerActive]}
                      onPress={() => setActiveTab(tab.key)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.tabText, selected && styles.tabTextActive]}>
                        {tab.label}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>

              <ScrollView
                key={group.JID}
                style={styles.body}
                contentContainerStyle={styles.bodyContent}
              >
                {activeTab === 'overview' ? (
                  <View style={styles.tabStack}>
                    <GroupOverview groupJid={groupJid} />
                    <Separator />
                    <SettingsSection title="Invite link">
                      <InviteLinkForm groupJid={groupJid} />
                    </SettingsSection>
                  </View>
                ) : null}

                {activeTab === 'participants' ? (
                  <View style={styles.tabStack}>
                    <ParticipantsPanel groupJid={groupJid} />
                    <Separator />
                    <SettingsSection title="Join requests">
                      <ParticipantRequests groupJid={groupJid} />
                    </SettingsSection>
                  </View>
                ) : null}

                {activeTab === 'settings' ? (
                  <View style={styles.tabStack}>
                    <SettingsSection title="Name">
                      <SetNameForm groupJid={groupJid} initialName={group.Name} />
                    </SettingsSection>
                    <Separator />
                    <SettingsSection title="Topic">
                      <SetTopicForm groupJid={groupJid} initialTopic={group.Topic} />
                    </SettingsSection>
                    <Separator />
                    <SettingsSection title="Photo">
                      <SetPhotoForm groupJid={groupJid} />
                    </SettingsSection>
                    <Separator />
                    <SettingsSection title="Permissions">
                      <View style={styles.permissionsStack}>
                        <SetAnnounceForm groupJid={groupJid} initialAnnounce={group.IsAnnounce} />
                        <SetLockedForm groupJid={groupJid} initialLocked={group.IsLocked} />
                      </View>
                    </SettingsSection>
                  </View>
                ) : null}
              </ScrollView>
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.78)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    height: '90%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    padding: 16,
    gap: 12,
  },
  header: {
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingBottom: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#e9edef',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14,
    color: '#aebac1',
    fontWeight: '600',
  },
  jidText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 10,
    backgroundColor: '#111b21',
    borderWidth: 1,
    borderColor: '#222e35',
    padding: 3,
    gap: 4,
  },
  tabTrigger: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabTriggerActive: {
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#25d366',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8696a0',
  },
  tabTextActive: {
    color: '#25d366',
    fontWeight: '600',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingBottom: 24,
  },
  tabStack: {
    flexDirection: 'column',
    gap: 20,
    paddingTop: 4,
  },
  section: {
    flexDirection: 'column',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#e9edef',
  },
  permissionsStack: {
    flexDirection: 'column',
    gap: 20,
  },
  separator: {
    height: 1,
    backgroundColor: '#222e35',
  },
})

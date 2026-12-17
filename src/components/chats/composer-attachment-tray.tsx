import { useState } from 'react'
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { X } from 'lucide-react-native'
import { useRecipientJid } from '../../stores/recipient'
import {
  QUICK_REPLIES,
  TRAY_ITEMS,
  type ComposerTrayActionId,
} from '../ui/chat/composertray/tray-items.config'
import { TrayActionIcon } from '../ui/chat/composertray/TrayActionIcon'
import { TrayContactForm } from '../ui/chat/composertray/TrayContactForm'
import { TrayLocationForm } from '../ui/chat/composertray/TrayLocationForm'
import { TrayMediaForm } from '../ui/chat/composertray/TrayMediaForm'
import { TrayPollForm } from '../ui/chat/composertray/TrayPollForm'

export type { ComposerTrayActionId } from '../ui/chat/composertray/tray-items.config'

interface ComposerAttachmentTrayProps {
  open: boolean
  onClose: () => void
  onSelect: (action: ComposerTrayActionId) => void
  recipientJid?: string
  onInsertQuickReply?: (text: string) => void
}

export function ComposerAttachmentTray({
  open,
  onClose,
  onSelect,
  recipientJid,
  onInsertQuickReply,
}: ComposerAttachmentTrayProps) {
  const storeJid = useRecipientJid()
  const targetPhone = recipientJid || storeJid
  const [activeTool, setActiveTool] = useState<ComposerTrayActionId | null>(null)

  if (!open) return null

  const closeAll = () => {
    setActiveTool(null)
    onClose()
  }

  const handlePick = (id: ComposerTrayActionId) => {
    onSelect(id)
    if (
      id === 'document' ||
      id === 'camera' ||
      id === 'gallery' ||
      id === 'location' ||
      id === 'contact' ||
      id === 'poll' ||
      id === 'quick-reply' ||
      id === 'payments' ||
      id === 'catalogue' ||
      id === 'event'
    ) {
      setActiveTool(id)
    }
  }

  return (
    <View style={styles.trayContainer}>
      <View style={styles.trayTopBar}>
        <View style={styles.dragHandle} />
        <TouchableOpacity
          style={styles.closeTrayBtn}
          onPress={closeAll}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel="Close panel"
        >
          <X size={14} color="#e9edef" strokeWidth={2} />
        </TouchableOpacity>
      </View>

      {activeTool === null ? (
        <View style={styles.grid}>
          {TRAY_ITEMS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.gridCell}
              onPress={() => handlePick(item.id)}
              activeOpacity={0.75}
            >
              {item.badge ? (
                <View style={styles.badgePill}>
                  <Text style={styles.badgeText}>{item.badge}</Text>
                </View>
              ) : null}
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: item.iconBg,
                    borderColor: item.borderColor,
                  },
                ]}
              >
                <TrayActionIcon id={item.id} color={item.iconColor} />
              </View>
              <Text style={styles.gridLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <ScrollView
          style={styles.toolScroll}
          contentContainerStyle={styles.toolScrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {activeTool === 'document' ||
          activeTool === 'camera' ||
          activeTool === 'gallery' ? (
            <TrayMediaForm
              mode={activeTool}
              phone={targetPhone}
              onDone={() => setActiveTool(null)}
            />
          ) : null}

          {activeTool === 'location' ? (
            <TrayLocationForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          ) : null}

          {activeTool === 'contact' ? (
            <TrayContactForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          ) : null}

          {activeTool === 'poll' ? (
            <TrayPollForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          ) : null}

          {activeTool === 'quick-reply' ? (
            <View style={styles.formStack}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>Quick Reply</Text>
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={() => setActiveTool(null)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.backBtnText}>Back</Text>
                </TouchableOpacity>
              </View>
              {QUICK_REPLIES.map((reply) => (
                <TouchableOpacity
                  key={reply}
                  style={styles.quickReplyItem}
                  onPress={() => {
                    onInsertQuickReply?.(reply)
                    closeAll()
                  }}
                  activeOpacity={0.75}
                >
                  <Text style={styles.quickReplyText}>{reply}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {activeTool === 'payments' ||
          activeTool === 'catalogue' ||
          activeTool === 'event' ? (
            <View style={styles.formStack}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>{activeTool}</Text>
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={() => setActiveTool(null)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.backBtnText}>Back</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.unsupportedNote}>
                Endpoint ya <Text style={styles.monoInline}>{activeTool}</Text> haipo kwenye{' '}
                <Text style={styles.monoInline}>src/api/send.ts</Text> bado.
              </Text>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  trayContainer: {
    backgroundColor: '#111b21',
    borderTopWidth: 1,
    borderTopColor: '#222e35',
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 12,
  },
  trayTopBar: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(233, 237, 239, 0.22)',
  },
  closeTrayBtn: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202c33',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: 4,
  },
  gridCell: {
    width: '20%',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 6,
    position: 'relative',
  },
  badgePill: {
    position: 'absolute',
    top: 2,
    right: 4,
    zIndex: 2,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#0b141a',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridLabel: {
    fontSize: 11,
    color: '#d1d7db',
    textAlign: 'center',
  },
  toolScroll: {
    maxHeight: 280,
  },
  toolScrollContent: {
    paddingTop: 4,
    paddingBottom: 6,
  },
  formStack: {
    gap: 10,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#222e35',
    paddingBottom: 8,
  },
  formTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#25d366',
    textTransform: 'capitalize',
  },
  backBtn: {
    borderRadius: 999,
    backgroundColor: '#202c33',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  backBtnText: {
    fontSize: 12,
    color: '#e9edef',
  },
  unsupportedNote: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
  },
  monoInline: {
    fontFamily: 'monospace',
    color: '#e9edef',
  },
  quickReplyItem: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  quickReplyText: {
    fontSize: 13.5,
    color: '#e9edef',
  },
})

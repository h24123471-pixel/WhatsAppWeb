import { useEffect, useRef, useState } from 'react'
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useWsStore, type WsStatus } from '../../lib/ws'

const dotColors: Record<WsStatus, string> = {
  connected: '#25d366',
  connecting: '#fbbf24',
  disconnected: '#6b7c85',
}

const labels: Record<WsStatus, string> = {
  connected: 'Live updates connected',
  connecting: 'Live updates reconnecting…',
  disconnected: 'Live updates offline',
}

export function WsBadge() {
  const status = useWsStore((state) => state.status)
  const [open, setOpen] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const showStatusPopover = () => {
    setOpen(true)
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setOpen(false), 2_200)
  }

  return (
    <View>
      <TouchableOpacity
        style={styles.trigger}
        onPress={showStatusPopover}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel={labels[status]}
      >
        <View style={[styles.dot, { backgroundColor: dotColors[status] }]} />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.popover} onPress={() => {}}>
            <View style={[styles.dot, { backgroundColor: dotColors[status] }]} />
            <Text style={styles.popoverText}>{labels[status]}</Text>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  trigger: {
    height: 32,
    minWidth: 24,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    backgroundColor: '#202c33',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.45)',
    alignItems: 'flex-end',
    paddingTop: 54,
    paddingHorizontal: 14,
  },
  popover: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#111b21',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  popoverText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#e9edef',
  },
})

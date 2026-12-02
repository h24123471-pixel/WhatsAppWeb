import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import type { DeviceState } from '../../api/types'

const stateBoxStyles: Record<DeviceState, ViewStyle> = {
  logged_in: {
    backgroundColor: 'rgba(37, 211, 102, 0.15)',
    borderColor: 'rgba(37, 211, 102, 0.35)',
  },
  connected: {
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  connecting: {
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    borderColor: 'rgba(251, 191, 36, 0.35)',
  },
  disconnected: {
    backgroundColor: '#202c33',
    borderColor: '#2a3942',
  },
}

const stateTextStyles: Record<DeviceState, TextStyle> = {
  logged_in: {
    color: '#25d366',
  },
  connected: {
    color: '#38bdf8',
  },
  connecting: {
    color: '#fbbf24',
  },
  disconnected: {
    color: '#8696a0',
  },
}

const stateLabels: Record<DeviceState, string> = {
  logged_in: 'Logged in',
  connected: 'Connected',
  connecting: 'Connecting',
  disconnected: 'Disconnected',
}

export function StateBadge({ state }: { state: DeviceState }) {
  const boxStyle = stateBoxStyles[state] ?? stateBoxStyles.disconnected
  const textStyle = stateTextStyles[state] ?? stateTextStyles.disconnected

  return (
    <View style={[styles.badge, boxStyle]}>
      <Text style={[styles.label, textStyle]} numberOfLines={1}>
        {stateLabels[state] ?? state}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
  },
})

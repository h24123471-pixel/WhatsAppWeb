import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native'

/** Mono-styled identifier (phone, JID, message ID, group ID). */
export function IdText({ value, style }: { value: string; style?: StyleProp<TextStyle> }) {
  return (
    <Text style={[styles.text, style]} selectable>
      {value}
    </Text>
  )
}

const styles = StyleSheet.create({
  text: {
    fontFamily: 'monospace',
    fontSize: 12,
    lineHeight: 16,
    color: '#8696a0',
  },
})

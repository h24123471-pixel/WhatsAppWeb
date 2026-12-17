import { StyleSheet, Text, View } from 'react-native'

export interface UpdatesEmptyDetailProps {
  message?: string
}

export function UpdatesEmptyDetail({
  message = 'Select a channel from the left or view a status',
}: UpdatesEmptyDetailProps) {
  return (
    <View style={styles.emptyDetail}>
      <Text maxFontSizeMultiplier={1.15} style={styles.emptyDetailText}>
        {message}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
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

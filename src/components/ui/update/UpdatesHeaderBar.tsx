import { StyleSheet, Text, View } from 'react-native'
import { UpdatesProfileAvatar } from './UpdatesProfileAvatar'

export interface UpdatesHeaderBarProps {
  deviceId: string
  title?: string
}

export function UpdatesHeaderBar({
  deviceId,
  title = 'Whatsapp\nUpdates',
}: UpdatesHeaderBarProps) {
  return (
    <View style={styles.headerBar}>
      <Text maxFontSizeMultiplier={1.15} style={styles.brandTitle} numberOfLines={2}>
        {title}
      </Text>
      <UpdatesProfileAvatar deviceId={deviceId} />
    </View>
  )
}

const styles = StyleSheet.create({
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 6,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
    color: '#e9edef',
    flexShrink: 1,
  },
})

import { StyleSheet, View } from 'react-native'

export function ChatListSkeleton({ count = 12 }: { count?: number }) {
  return (
    <View style={styles.skeletonList}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={styles.skeletonRow}>
          <View style={styles.skeletonAvatar} />
          <View style={styles.skeletonLines}>
            <View style={styles.skeletonLinePrimary} />
            <View style={styles.skeletonLineSecondary} />
          </View>
          <View style={styles.skeletonTime} />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  skeletonList: {
    flexDirection: 'column',
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(233, 237, 239, 0.04)',
  },
  skeletonAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#202c33',
  },
  skeletonLines: {
    flex: 1,
    gap: 7,
  },
  skeletonLinePrimary: {
    height: 12,
    width: '70%',
    borderRadius: 6,
    backgroundColor: '#202c33',
  },
  skeletonLineSecondary: {
    height: 10,
    width: '45%',
    borderRadius: 5,
    backgroundColor: '#111b21',
  },
  skeletonTime: {
    width: 34,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#202c33',
  },
})

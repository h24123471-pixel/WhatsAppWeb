import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'

export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon?: ReactNode
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <View style={styles.card}>
      {icon ? <View style={styles.iconBadge}>{icon}</View> : null}
      <View style={styles.textGroup}>
        <Text style={styles.title}>{title}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      {action ? <View style={styles.actionWrap}>{action}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 20,
    paddingVertical: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(37, 211, 102, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(37, 211, 102, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textGroup: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
    color: '#e9edef',
    textAlign: 'center',
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
    textAlign: 'center',
    maxWidth: 320,
  },
  actionWrap: {
    marginTop: 4,
    alignItems: 'center',
  },
})

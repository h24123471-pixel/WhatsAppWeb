import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'

export function ActionCard({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <View style={styles.content}>{children}</View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 14,
  },
  header: {
    flexDirection: 'column',
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
    color: '#e9edef',
  },
  description: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
  },
  content: {
    flexDirection: 'column',
    gap: 12,
  },
})

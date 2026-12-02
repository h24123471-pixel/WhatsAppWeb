import type { ReactNode } from 'react'
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { appMetrics } from '../../api/app'
import { formatBytes, formatDuration } from '../../lib/format'
import { usePrivateQuery } from '../../lib/private-query'
import { useConnection } from '../../stores/connection'

function getApiError(error: unknown): { status?: number; message: string } {
  if (typeof error === 'string') return { message: error }
  if (!(error instanceof Error) && (typeof error !== 'object' || error === null)) {
    return { message: 'Unknown error' }
  }

  const value = error as {
    status?: unknown
    response?: { status?: unknown }
    message?: unknown
  }
  const status = typeof value.status === 'number'
    ? value.status
    : typeof value.response?.status === 'number'
      ? value.response.status
      : undefined

  return {
    status,
    message: typeof value.message === 'string' ? value.message : 'Unknown error',
  }
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} selectable>
        {children}
      </Text>
    </View>
  )
}

export function MetricsCard() {
  const status = useConnection((state: { status: any }) => state.status)
  const { data, isLoading, error, refetch, isFetching } = usePrivateQuery({
    queryKey: ['app-metrics'],
    queryFn: appMetrics,
    enabled: status === 'connected',
    refetchInterval: 30_000,
    retry: false,
  })

  const memory = data?.system.memory
  const fs = data?.system.filesystem
  const apiError = error ? getApiError(error) : null

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Server health</Text>
          <Text style={styles.description}>Reported by GET /app/metrics, refreshed every 30s</Text>
        </View>

        <TouchableOpacity
          style={[styles.refreshBtn, isFetching && styles.btnDisabled]}
          accessibilityLabel="Refresh metrics"
          disabled={isFetching}
          onPress={() => void refetch()}
          activeOpacity={0.8}
        >
          {isFetching ? (
            <ActivityIndicator size="small" color="#25d366" />
          ) : (
            <Text style={styles.refreshIcon}>↻</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {isLoading ? <View style={styles.skeletonBox} /> : null}

        {apiError ? (
          <Text style={styles.mutedText}>
            {apiError.status === 404
              ? 'This server does not expose /app/metrics yet (needs a newer gowa release).'
              : `Couldn't load metrics: ${apiError.message}`}
          </Text>
        ) : null}

        {/* A failed poll keeps the last data; hide it rather than show stale numbers. */}
        {!error && data && memory && fs ? (
          <View style={styles.rowsList}>
            <Row label="Uptime">{formatDuration(data.system.uptime_seconds)}</Row>
            <Row label="Devices (connected / logged in / total)">
              {data.devices.connected} / {data.devices.logged_in} / {data.devices.total}
            </Row>
            <Row label="Session store">{data.session_store}</Row>
            {memory.process_rss_bytes !== null ? (
              <Row label="Memory (process)">{formatBytes(memory.process_rss_bytes)}</Row>
            ) : (
              <Row label="Memory (Go runtime)">{formatBytes(memory.runtime_sys_bytes)}</Row>
            )}
            {memory.container_bytes !== null ? (
              <Row label="Memory (container)">
                {formatBytes(memory.container_bytes)}
                {memory.container_limit_bytes !== null
                  ? ` of ${formatBytes(memory.container_limit_bytes)}`
                  : ''}
              </Row>
            ) : null}
            {Object.entries(data.system.folders).map(([name, folder]) => (
              <Row key={name} label={`Disk: ${name}`}>
                {formatBytes(folder.bytes)} · {folder.files.toLocaleString()} files
              </Row>
            ))}
            {fs.free_bytes !== null && fs.total_bytes !== null ? (
              <Row label="Volume free">
                {formatBytes(fs.free_bytes)} of {formatBytes(fs.total_bytes)}
              </Row>
            ) : null}
            <Row label="Goroutines">{memory.goroutines.toLocaleString()}</Row>
            <Row label="Go">{data.system.go_version}</Row>
          </View>
        ) : null}
      </View>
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
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  description: {
    fontSize: 12,
    color: '#8696a0',
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshIcon: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  content: {
    flexDirection: 'column',
    gap: 10,
  },
  skeletonBox: {
    height: 128,
    borderRadius: 10,
    backgroundColor: '#0b141a',
    borderWidth: 1,
    borderColor: '#222e35',
    opacity: 0.65,
  },
  mutedText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#8696a0',
  },
  rowsList: {
    flexDirection: 'column',
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLabel: {
    flex: 1,
    fontSize: 13,
    color: '#8696a0',
  },
  rowValue: {
    maxWidth: '58%',
    textAlign: 'right',
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})

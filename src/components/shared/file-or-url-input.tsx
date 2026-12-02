import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'

export interface NativePickedFile {
  uri: string
  name?: string
  type?: string
  size?: number
}

export interface FileOrUrl {
  file?: NativePickedFile
  url: string
}

export function FileOrUrlInput({
  label,
  accept,
  value,
  onChange,
  onPickFile,
}: {
  label: string
  accept?: string
  value: FileOrUrl
  onChange: (value: FileOrUrl) => void
  onPickFile?: (accept?: string) => Promise<NativePickedFile | undefined> | NativePickedFile | undefined
}) {
  const handlePick = async () => {
    if (!onPickFile) return
    const picked = await onPickFile(accept)
    if (picked) {
      onChange({ ...value, file: picked })
    }
  }

  const fileLabel = value.file?.name || value.file?.uri

  return (
    <View style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.label}>{label} — upload</Text>

        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.pickButton, !onPickFile && styles.buttonDisabled]}
            disabled={!onPickFile}
            onPress={() => void handlePick()}
            activeOpacity={0.8}
          >
            <Text style={styles.pickButtonText}>Choose {label.toLowerCase()}</Text>
          </TouchableOpacity>

          {value.file ? (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => onChange({ ...value, file: undefined })}
              activeOpacity={0.8}
            >
              <Text style={styles.clearButtonText}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {fileLabel ? (
          <Text style={styles.fileName} numberOfLines={1} ellipsizeMode="middle">
            {fileLabel}
          </Text>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.label}>…or {label.toLowerCase()} URL</Text>
        <TextInput
          style={styles.input}
          placeholder="https://example.com/media"
          placeholderTextColor="#8696a0"
          value={value.url}
          onChangeText={(text) => onChange({ ...value, url: text })}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'column',
    gap: 12,
  },
  section: {
    flexDirection: 'column',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  pickButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  clearButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(241, 92, 109, 0.4)',
    backgroundColor: 'rgba(241, 92, 109, 0.12)',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  clearButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#f15c6d',
  },
  fileName: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#8696a0',
  },
  input: {
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    color: '#e9edef',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
})

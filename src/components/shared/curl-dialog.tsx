import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native'
import type { ApiRequest } from '../../api/request'
import { hasFileField, toCurl, type CurlOptions } from '../../lib/curl'
import { sameOriginBaseUrl } from '../../lib/url'
import { useConnection } from '../../stores/connection'
import { useDeviceStore } from '../../stores/device'

export type NativeClipboardCopy = (text: string) => Promise<void> | void

function notifyCopied() {
  if (Platform.OS === 'android') {
    ToastAndroid.show('cURL copied', ToastAndroid.SHORT)
  }
}

/** Connection details the command needs, mirroring the axios interceptor. */
function useCurlOptions(): Omit<CurlOptions, 'revealSecrets'> {
  const baseUrl = useConnection((state) => state.baseUrl)
  const username = useConnection((state) => state.username)
  const password = useConnection((state) => state.password)
  const deviceId = useDeviceStore((state) => state.selectedDeviceId)
  return { baseUrl: baseUrl ?? sameOriginBaseUrl(), username, password, deviceId }
}

function CurlDialog({
  request,
  open,
  onOpenChange,
  onCopyText,
}: {
  request: ApiRequest
  open: boolean
  onOpenChange: (open: boolean) => void
  onCopyText?: NativeClipboardCopy
}) {
  const options = useCurlOptions()
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  // Only render while open: bodies can carry large base64 images.
  const masked = open ? toCurl(request, { ...options, revealSecrets: false }) : ''
  const secret = Boolean(options.username && options.password)

  const copy = async () => {
    const fullCurl = toCurl(request, { ...options, revealSecrets: true })
    if (onCopyText) {
      await onCopyText(fullCurl)
    }
    setCopied(true)
    notifyCopied()
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setCopied(false), 2_000)
  }

  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      onRequestClose={() => onOpenChange(false)}
    >
      <Pressable style={styles.backdrop} onPress={() => onOpenChange(false)}>
        <Pressable style={styles.modalCard} onPress={() => {}}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              cURL for {request.method} {request.path}
            </Text>
            <Text style={styles.modalDescription}>
              The same request this form sends. Run it anywhere curl is installed.
            </Text>
          </View>

          <ScrollView style={styles.codeBox} horizontal>
            <Text style={styles.codeText} selectable>
              {masked}
            </Text>
          </ScrollView>

          {secret || hasFileField(request) ? (
            <View style={styles.notesList}>
              {secret ? (
                <Text style={styles.noteItem}>
                  • Your password is hidden here — the copied command contains it.
                </Text>
              ) : null}
              {hasFileField(request) ? (
                <Text style={styles.noteItem}>
                  • Replace the filename after @ with the path on disk.
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => onOpenChange(false)}
              activeOpacity={0.8}
            >
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.copyBtn} onPress={() => void copy()} activeOpacity={0.8}>
              <Text style={styles.copyBtnText}>{copied ? '✓ Copied' : 'Copy'}</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/**
 * Submit button plus a cURL preview of the request that button would send.
 * Both share `disabled`, so the command always matches a request that works.
 */
export function FormActions({
  submitLabel,
  pending,
  disabled,
  request,
  onSubmit,
  onCopyText,
}: {
  submitLabel: string
  pending: boolean
  disabled: boolean
  request: ApiRequest
  onSubmit?: () => void
  onCopyText?: NativeClipboardCopy
}) {
  const [open, setOpen] = useState(false)
  const isBlocked = pending || disabled

  return (
    <View style={styles.row}>
      <TouchableOpacity
        style={[styles.submitBtn, isBlocked && styles.btnDisabled]}
        disabled={isBlocked}
        onPress={() => onSubmit?.()}
        activeOpacity={0.8}
      >
        {pending ? <ActivityIndicator size="small" color="#0b141a" /> : null}
        <Text style={styles.submitBtnText}>{submitLabel}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.curlBtn, disabled && styles.btnDisabled]}
        disabled={disabled}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        <Text style={styles.curlBtnText}>{'</> cURL'}</Text>
      </TouchableOpacity>

      <CurlDialog
        request={request}
        open={open}
        onOpenChange={setOpen}
        onCopyText={onCopyText}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0b141a',
  },
  curlBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#202c33',
    borderWidth: 1,
    borderColor: '#2a3942',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  curlBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 26, 0.8)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 640,
    maxHeight: '85%',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    padding: 16,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'column',
    gap: 4,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#e9edef',
  },
  modalDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: '#8696a0',
  },
  codeBox: {
    maxHeight: 280,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    padding: 12,
  },
  codeText: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'monospace',
    color: '#e9edef',
  },
  notesList: {
    flexDirection: 'column',
    gap: 4,
  },
  noteItem: {
    fontSize: 12,
    lineHeight: 17,
    color: '#8696a0',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  closeBtn: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#e9edef',
  },
  copyBtn: {
    borderRadius: 8,
    backgroundColor: '#25d366',
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  copyBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0b141a',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})

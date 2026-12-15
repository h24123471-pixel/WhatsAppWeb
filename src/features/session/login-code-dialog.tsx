import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Copy, MoreVertical, Settings } from 'lucide-react-native'
import { deviceStatus, loginDeviceWithCode } from '../../api/devices'
import type { RegistryDevice } from '../../api/types'
import {
  CountrySelect,
  WORLD_COUNTRIES,
  type CountryOption,
} from '../../components/country-select'
import { useDeviceStore } from '../../stores/device'

const STATUS_POLL_MS = 3_000

export type FeedbackHandler = (message: string, variant: 'success' | 'error') => void

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  if (error && typeof error === 'object' && 'message' in error) {
    const message = error.message
    if (typeof message === 'string') return message
  }
  return 'Unable to log in with phone number.'
}

function formatGroupedPhone(dial: string, digits: string): string {
  const cleanDial = dial.startsWith('+') ? dial : dial ? `+${dial}` : ''
  const groups = digits.match(/.{1,3}/g) ?? [digits]
  return `${cleanDial} ${groups.join(' ')}`.trim()
}

function isStatusLoggedIn(status: unknown): boolean {
  if (!status || typeof status !== 'object') return false
  const rec = status as Record<string, unknown>
  return Boolean(
    rec.is_logged_in === true ||
      rec.logged_in === true ||
      rec.connected === true ||
      rec.state === 'logged_in' ||
      rec.state === 'connected',
  )
}

function findCountryByDialDigits(rawDial: string): CountryOption | undefined {
  const digits = rawDial.replace(/\D/g, '')
  if (!digits) return undefined

  const sorted = [...WORLD_COUNTRIES].sort(
    (a, b) => b.dial.replace(/\D/g, '').length - a.dial.replace(/\D/g, '').length,
  )
  return sorted.find((c) => c.dial.replace(/\D/g, '') === digits)
}

export function LoginCodeDialog({
  device,
  onOpenChange,
  onLoginSuccess,
  onFeedback,
  onCopyCode,
}: {
  device: RegistryDevice | null
  onOpenChange?: (open: boolean) => void
  onNavigateQrLogin?: () => void
  onLoginSuccess?: () => void
  onFeedback?: FeedbackHandler
  onCopyCode?: (code: string) => void | Promise<void>
}) {
  const queryClient = useQueryClient()
  const markDevicePaired = useDeviceStore((s) => s.markDevicePaired)
  const selectDevice = useDeviceStore((s) => s.selectDevice)

  const defaultCountry = useMemo(
    () => WORLD_COUNTRIES.find((c) => c.code === 'tz') ?? WORLD_COUNTRIES[0],
    [],
  )

  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(defaultCountry)
  const [dialInput, setDialInput] = useState<string>(() =>
    defaultCountry.dial.replace(/\D/g, ''),
  )
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [phone, setPhone] = useState('')
  const [submittedPhoneLabel, setSubmittedPhoneLabel] = useState('')
  const [pairCode, setPairCode] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const deviceId = device?.id?.trim() || null
  const succeededRef = useRef(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (!deviceId) return
    succeededRef.current = false
    setDropdownOpen(false)
    setSelectedCountry(defaultCountry)
    setDialInput(defaultCountry.dial.replace(/\D/g, ''))
    setPhone('')
    setSubmittedPhoneLabel('')
    setPairCode(null)
    setCopied(false)
    setPhoneError(null)
  }, [deviceId, defaultCountry])

  useEffect(() => {
    if (!deviceId || !pairCode) return
    const activeId = deviceId
    const poll = setInterval(() => {
      void deviceStatus(activeId)
        .then((status) => {
          const rec =
            status && typeof status === 'object'
              ? (status as unknown as Record<string, unknown>)
              : null
          if (isStatusLoggedIn(status) && !succeededRef.current) {
            succeededRef.current = true
            selectDevice(activeId)
            markDevicePaired(activeId, {
              jid: typeof rec?.jid === 'string' ? rec.jid : undefined,
              displayName:
                typeof rec?.display_name === 'string'
                  ? rec.display_name
                  : submittedPhoneLabel || undefined,
              phone: submittedPhoneLabel || undefined,
            })
            onFeedback?.('Device paired successfully', 'success')
            void queryClient.invalidateQueries({ queryKey: ['devices'] })
            void queryClient.invalidateQueries({
              predicate: (q) => q.queryKey.includes(activeId),
            })
            onLoginSuccess?.()
            if (onOpenChange) {
              onOpenChange(false)
            }
          }
        })
        .catch(() => undefined)
    }, STATUS_POLL_MS)
    return () => clearInterval(poll)
  }, [
    deviceId,
    markDevicePaired,
    onFeedback,
    onLoginSuccess,
    onOpenChange,
    pairCode,
    queryClient,
    selectDevice,
    submittedPhoneLabel,
  ])

  const handleSelectCountry = useCallback((country: CountryOption) => {
    setSelectedCountry(country)
    setDialInput(country.dial.replace(/\D/g, ''))
    setDropdownOpen(false)
    if (phoneError) setPhoneError(null)
  }, [phoneError])

  const handleDialChange = useCallback((text: string) => {
    const cleanDigits = text.replace(/\D/g, '')
    setDialInput(cleanDigits)
    if (phoneError) setPhoneError(null)

    const matched = findCountryByDialDigits(cleanDigits)
    if (matched) {
      setSelectedCountry(matched)
    }
  }, [phoneError])

  const onSubmit = useCallback(async () => {
    if (submitting) return
    if (!deviceId) {
      setPhoneError('Device session is not ready. Please reopen and try again.')
      return
    }

    const dialDigits = dialInput.replace(/\D/g, '') || selectedCountry.dial.replace(/\D/g, '')
    let digits = phone.replace(/\D/g, '').replace(/^0+/, '')

    if (dialDigits && digits.startsWith(dialDigits) && digits.length > dialDigits.length + 4) {
      digits = digits.slice(dialDigits.length)
    }

    if (!digits || digits.length < 6) {
      setPhoneError('Please enter a valid phone number.')
      return
    }

    setPhoneError(null)
    setDropdownOpen(false)
    setSubmitting(true)
    selectDevice(deviceId)
    const fullPhone = `${dialDigits}${digits}`

    try {
      const response = await loginDeviceWithCode(deviceId, fullPhone)
      setSubmittedPhoneLabel(formatGroupedPhone(dialDigits, digits))
      setPairCode(response.pair_code)
    } catch (err) {
      onFeedback?.(getErrorMessage(err), 'error')
    } finally {
      setSubmitting(false)
    }
  }, [deviceId, submitting, dialInput, selectedCountry, phone, selectDevice, onFeedback])

  const normalizedEightChars = useMemo(() => {
    if (!pairCode) return null
    const clean = pairCode.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (clean.length < 8) return null
    return clean.slice(0, 8)
  }, [pairCode])

  const codeChars = useMemo(() => {
    if (!pairCode) return []
    if (normalizedEightChars) {
      return normalizedEightChars.split('')
    }
    return pairCode
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .split('')
  }, [normalizedEightChars, pairCode])

  const hasEightCode = Boolean(normalizedEightChars)

  const copyCode = useCallback(async () => {
    if (!normalizedEightChars) return
    const formatted = `${normalizedEightChars.slice(0, 4)}-${normalizedEightChars.slice(4, 8)}`
    await onCopyCode?.(formatted)
    onFeedback?.(`Copied code ${formatted}`, 'success')
    setCopied(true)
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current)
    }
    copyTimerRef.current = setTimeout(() => setCopied(false), 2_000)
  }, [normalizedEightChars, onCopyCode, onFeedback])

  const handleEditPhone = () => {
    succeededRef.current = false
    setPairCode(null)
    setCopied(false)
    setPhoneError(null)
  }

  const nextDisabled = submitting || !phone.trim()

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        {pairCode ? (
          <View>
            <View style={styles.headerBlock}>
              <Text style={styles.headingLeft}>Enter code on phone</Text>
              <Text style={styles.subtextLeft}>
                Linking WhatsApp account{' '}
                <Text style={styles.phoneHighlight}>{submittedPhoneLabel || phone}</Text>{' '}
                <Text style={styles.inlineLink} onPress={handleEditPhone}>
                  (edit)
                </Text>
              </Text>
            </View>

            <View style={styles.codeSection}>
              <View style={styles.codeCard}>
                {codeChars.slice(0, 4).map((ch, idx) => (
                  <View key={`left-${idx}`} style={styles.charTile}>
                    <Text style={styles.charText} selectable>
                      {ch}
                    </Text>
                  </View>
                ))}
                {codeChars.length > 4 ? <Text style={styles.dashText}>-</Text> : null}
                {codeChars.slice(4, 8).map((ch, idx) => (
                  <View key={`right-${idx}`} style={styles.charTile}>
                    <Text style={styles.charText} selectable>
                      {ch}
                    </Text>
                  </View>
                ))}
              </View>

              {hasEightCode ? (
                <TouchableOpacity
                  style={[styles.copyBtn, copied && styles.copyBtnActive]}
                  onPress={() => void copyCode()}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Copy pairing code"
                >
                  {copied ? (
                    <Check size={16} color="#0b141a" strokeWidth={2.4} />
                  ) : (
                    <Copy size={16} color="#0b141a" strokeWidth={2.2} />
                  )}
                  <Text style={styles.copyBtnText}>{copied ? 'Copied' : 'Copy'}</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <View style={styles.stepsList}>
              <View style={styles.stepRow}>
                <View style={styles.stepCircle}>
                  <Text style={styles.stepNum}>1</Text>
                </View>
                <Text style={styles.stepText}>
                  Open WhatsApp <Text style={styles.inlineBadge}>WA</Text> on your phone
                </Text>
              </View>

              <View style={styles.stepRow}>
                <View style={styles.stepCircle}>
                  <Text style={styles.stepNum}>2</Text>
                </View>
                <View style={styles.stepRichRow}>
                  <Text style={styles.stepText}>On Android tap Menu</Text>
                  <MoreVertical size={14} color="#8696a0" strokeWidth={2} />
                  <Text style={styles.stepText}>· On iPhone tap Settings</Text>
                  <Settings size={14} color="#8696a0" strokeWidth={2} />
                </View>
              </View>

              <View style={styles.stepRow}>
                <View style={styles.stepCircle}>
                  <Text style={styles.stepNum}>3</Text>
                </View>
                <Text style={styles.stepText}>
                  Tap <Text style={styles.stepBold}>Linked devices</Text>, then{' '}
                  <Text style={styles.stepBold}>Link device</Text>
                </Text>
              </View>

              <View style={styles.stepRow}>
                <View style={styles.stepCircle}>
                  <Text style={styles.stepNum}>4</Text>
                </View>
                <Text style={styles.stepText}>
                  Tap <Text style={styles.stepBold}>Link with phone number instead</Text> and enter
                  this code on your phone
                </Text>
              </View>
            </View>

            <View style={styles.codeFooterRow}>
              <View style={styles.waitingRow}>
                <ActivityIndicator size="small" color="#25d366" />
                <Text style={styles.waitingText}>{copied ? 'Code copied' : 'Waiting…'}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View>
            <View style={styles.headerCenter}>
              <Text style={styles.headingCenter}>Enter phone number</Text>
              <Text style={styles.subtextCenter}>
                Select a country and enter your phone number.
              </Text>
            </View>

            <View style={styles.formFields}>
              <CountrySelect
                value={selectedCountry}
                onChange={handleSelectCountry}
                open={dropdownOpen}
                onOpenChange={(nextOpen) => setDropdownOpen(nextOpen)}
              />

              <View style={styles.phoneInputRow}>
                <Text style={styles.plusSign}>+</Text>
                <TextInput
                  style={styles.dialInput}
                  value={dialInput}
                  onChangeText={handleDialChange}
                  placeholder="255"
                  placeholderTextColor="#8696a0"
                  keyboardType="number-pad"
                  maxLength={4}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.dialDivider} />
                <TextInput
                  style={styles.phoneInput}
                  placeholder="Phone number"
                  placeholderTextColor="#8696a0"
                  value={phone}
                  onChangeText={(text) => {
                    setPhone(text)
                    if (phoneError) setPhoneError(null)
                  }}
                  keyboardType="phone-pad"
                  autoComplete="tel-national"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            <View style={styles.submitArea}>
              <TouchableOpacity
                style={[styles.nextBtn, nextDisabled && styles.btnDisabled]}
                disabled={nextDisabled}
                onPress={() => void onSubmit()}
                activeOpacity={0.8}
              >
                {submitting ? <ActivityIndicator size="small" color="#0b141a" /> : null}
                <Text style={styles.nextBtnText}>Next</Text>
              </TouchableOpacity>

              {phoneError ? <Text style={styles.errorText}>{phoneError}</Text> : null}
            </View>
          </View>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b141a',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  card: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#111b21',
    paddingHorizontal: 22,
    paddingVertical: 26,
  },
  headerBlock: {
    marginBottom: 18,
  },
  headerCenter: {
    marginBottom: 20,
    alignItems: 'center',
  },
  headingLeft: {
    fontSize: 22,
    fontWeight: '600',
    color: '#e9edef',
    marginBottom: 6,
  },
  headingCenter: {
    fontSize: 22,
    fontWeight: '600',
    color: '#e9edef',
    textAlign: 'center',
    marginBottom: 6,
  },
  subtextLeft: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#8696a0',
  },
  subtextCenter: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#8696a0',
    textAlign: 'center',
  },
  phoneHighlight: {
    fontWeight: '600',
    color: '#e9edef',
  },
  inlineLink: {
    fontWeight: '600',
    color: '#25d366',
    textDecorationLine: 'underline',
  },
  codeSection: {
    gap: 10,
    marginBottom: 20,
  },
  codeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#222e35',
    backgroundColor: '#0b141a',
    paddingHorizontal: 10,
    paddingVertical: 14,
  },
  charTile: {
    width: 30,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
  },
  charText: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: '#25d366',
  },
  dashText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#8696a0',
    paddingHorizontal: 2,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingVertical: 10,
    paddingHorizontal: 18,
  },
  copyBtnActive: {
    backgroundColor: '#20bd5a',
  },
  copyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0b141a',
  },
  stepsList: {
    gap: 10,
    marginBottom: 20,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#202c33',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNum: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#e9edef',
  },
  stepRichRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
  },
  stepText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#e9edef',
  },
  stepBold: {
    fontWeight: '600',
    color: '#e9edef',
  },
  inlineBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#25d366',
  },
  codeFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    paddingTop: 4,
  },
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  waitingText: {
    fontSize: 12,
    color: '#8696a0',
  },
  formFields: {
    gap: 14,
    marginBottom: 22,
  },
  phoneInputRow: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2a3942',
    backgroundColor: '#0b141a',
    paddingHorizontal: 18,
  },
  plusSign: {
    fontSize: 15,
    fontWeight: '600',
    color: '#8696a0',
  },
  dialInput: {
    minWidth: 38,
    fontSize: 15,
    fontWeight: '600',
    color: '#e9edef',
    paddingVertical: 0,
  },
  dialDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#2a3942',
    marginRight: 2,
  },
  phoneInput: {
    flex: 1,
    fontSize: 15,
    color: '#e9edef',
    paddingVertical: 0,
  },
  submitArea: {
    alignItems: 'center',
    gap: 14,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    backgroundColor: '#25d366',
    paddingHorizontal: 24,
    paddingVertical: 11,
  },
  nextBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#0b141a',
  },
  errorText: {
    fontSize: 12.5,
    color: '#f15c6d',
    textAlign: 'center',
  },
  btnDisabled: {
    opacity: 0.45,
  },
})

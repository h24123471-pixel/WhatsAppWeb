import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { deviceStatus, loginDeviceWithCode } from '@/api/devices'
import type { RegistryDevice } from '@/api/types'
import {
  CountrySelect,
  WORLD_COUNTRIES,
  type CountryOption,
} from '@/components/country-select'
import { toApiError } from '@/lib/api-error'

const STATUS_POLL_MS = 3_000

function formatGroupedPhone(dial: string, digits: string): string {
  const groups = digits.match(/.{1,3}/g) ?? [digits]
  return `${dial} ${groups.join(' ')}`.trim()
}

export function LoginCodeDialog({
  device,
  onOpenChange,
}: {
  device: RegistryDevice | null
  onOpenChange?: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(
    () => WORLD_COUNTRIES.find((c) => c.code === 'tz') ?? WORLD_COUNTRIES[0],
  )
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [phone, setPhone] = useState('')
  const [submittedPhoneLabel, setSubmittedPhoneLabel] = useState('')
  const [pairCode, setPairCode] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const deviceId = device?.id ?? null
  const succeededRef = useRef(false)

  const openQrLogin = useCallback(() => {
    navigate('/login/qr')
  }, [navigate])

  useEffect(() => {
    if (!deviceId) return
    succeededRef.current = false
    setDropdownOpen(false)
    setPhone('')
    setSubmittedPhoneLabel('')
    setPairCode(null)
    setCopied(false)
    setPhoneError(null)
  }, [deviceId])

  useEffect(() => {
    if (!deviceId || !pairCode) return
    const poll = window.setInterval(() => {
      void deviceStatus(deviceId)
        .then((status) => {
          if (status.is_logged_in && !succeededRef.current) {
            succeededRef.current = true
            toast.success('Device paired successfully')
            void queryClient.invalidateQueries({ queryKey: ['devices'] })
            navigate('/account', { replace: true })
            if (onOpenChange) {
              onOpenChange(false)
            }
          }
        })
        .catch(() => undefined)
    }, STATUS_POLL_MS)
    return () => window.clearInterval(poll)
  }, [deviceId, pairCode, queryClient, navigate, onOpenChange])

  const onSubmit = useCallback(
    async (event: FormEvent) => {
      event.preventDefault()
      if (!deviceId) return
      const digits = phone.replace(/\D/g, '').replace(/^0+/, '')
      if (!digits || digits.length < 6) {
        setPhoneError('Please enter a valid phone number.')
        return
      }

      setPhoneError(null)
      setDropdownOpen(false)
      setSubmitting(true)
      const dialDigits = selectedCountry.dial.replace(/\D/g, '')
      const fullPhone = `${dialDigits}${digits}`

      try {
        const response = await loginDeviceWithCode(deviceId, fullPhone)
        setSubmittedPhoneLabel(formatGroupedPhone(selectedCountry.dial, digits))
        setPairCode(response.pair_code)
      } catch (err) {
        toast.error(toApiError(err).message)
      } finally {
        setSubmitting(false)
      }
    },
    [deviceId, phone, selectedCountry],
  )

  const codeChars = useMemo(() => {
    if (!pairCode) return []
    const clean = pairCode
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .padEnd(8, 'X')
      .slice(0, 8)
    return clean.split('')
  }, [pairCode])

  const copyCode = async () => {
    if (!pairCode) return
    const formatted =
      codeChars.length === 8
        ? `${codeChars.slice(0, 4).join('')}-${codeChars.slice(4, 8).join('')}`
        : pairCode
    await navigator.clipboard.writeText(formatted)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2_000)
  }

  const handleEditPhone = () => {
    setPairCode(null)
    setCopied(false)
  }

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] w-full items-center justify-center bg-[#fcf5eb] px-4 py-8">
      <div className="w-full max-w-[440px] rounded-[24px] border border-[#d9dee2] bg-white p-7 text-[#111b21] shadow-[0_2px_10px_rgba(11,20,26,0.06)] sm:px-9 sm:py-10">
        {pairCode ? (
          <div>
            <div className="mb-5">
              <h2 className="mb-1.5 text-[24px] font-normal tracking-[-0.2px] text-[#111b21]">
                Enter code on phone
              </h2>
              <p className="text-[13.5px] leading-[1.4] text-[#54656f]">
                Linking WhatsApp account{' '}
                <span className="font-medium text-[#111b21]">
                  {submittedPhoneLabel || phone}
                </span>{' '}
                (
                <button
                  type="button"
                  onClick={handleEditPhone}
                  className="cursor-pointer font-medium text-[#008069] underline underline-offset-2"
                >
                  edit
                </button>
                )
              </p>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => void copyCode()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  void copyCode()
                }
              }}
              title="Click to copy pairing code"
              className="mb-5 flex cursor-pointer items-center justify-center gap-1.5 rounded-[12px] bg-[#f0f2f5] px-3 py-4 select-all"
            >
              {codeChars.slice(0, 4).map((ch, idx) => (
                <span
                  key={`left-${idx}`}
                  className="inline-flex h-[36px] w-[31px] items-center justify-center rounded-[5px] border border-[#d1d7db] bg-white text-[15px] font-semibold text-[#111b21] shadow-[0_1px_1px_rgba(11,20,26,0.04)]"
                >
                  {ch}
                </span>
              ))}
              <span className="px-0.5 text-[15px] font-medium text-[#54656f]">-</span>
              {codeChars.slice(4, 8).map((ch, idx) => (
                <span
                  key={`right-${idx}`}
                  className="inline-flex h-[36px] w-[31px] items-center justify-center rounded-[5px] border border-[#d1d7db] bg-white text-[15px] font-semibold text-[#111b21] shadow-[0_1px_1px_rgba(11,20,26,0.04)]"
                >
                  {ch}
                </span>
              ))}
            </div>

            <ol className="mb-5 list-none">
              <li className="relative flex items-start gap-3 py-1.5 text-[13.5px] leading-[1.42] text-[#111b21] after:absolute after:top-[28px] after:left-[10.5px] after:h-[18px] after:w-[1px] after:bg-[#cbd2d9]">
                <span className="z-10 mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border border-[#aebac1] bg-white text-[11.5px] font-medium text-[#3b4a54]">
                  1
                </span>
                <span>
                  Open WhatsApp
                  <span
                    aria-hidden="true"
                    className="mx-0.5 inline-flex size-[17px] items-center justify-center rounded-[4px] bg-[#25d366] align-[-3px]"
                  >
                    <svg viewBox="0 0 24 24" className="size-[11px]">
                      <path
                        fill="#ffffff"
                        d="M12 3a9 9 0 0 0-7.75 13.54L3 21l4.6-1.21A9 9 0 1 0 12 3zm4.58 12.64c-.19.54-1.12 1.03-1.54 1.1-.4.06-.9.09-1.45-.09-.33-.11-.76-.25-1.3-.49-2.29-.99-3.79-3.3-3.9-3.45-.12-.15-.94-1.25-.94-2.38 0-1.13.59-1.69.8-1.92.21-.23.46-.28.62-.28h.45c.15 0 .34-.05.53.41.19.46.66 1.61.72 1.73.06.12.1.25.02.41-.08.15-.12.25-.23.38-.12.14-.25.31-.35.41-.12.12-.24.24-.1.48.14.23.61 1.01 1.31 1.64.9.8 1.67 1.05 1.9 1.17.23.12.37.1.51-.06.14-.15.59-.68.74-.92.15-.23.31-.19.52-.12.21.08 1.36.64 1.6.76.23.12.39.17.44.27.06.1.06.56-.13 1.1z"
                      />
                    </svg>
                  </span>
                  on your phone
                </span>
              </li>

              <li className="relative flex items-start gap-3 py-1.5 text-[13.5px] leading-[1.42] text-[#111b21] after:absolute after:top-[28px] after:left-[10.5px] after:h-[18px] after:w-[1px] after:bg-[#cbd2d9]">
                <span className="z-10 mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border border-[#aebac1] bg-white text-[11.5px] font-medium text-[#3b4a54]">
                  2
                </span>
                <span>
                  On Android tap Menu
                  <span
                    aria-hidden="true"
                    className="mx-0.5 inline-flex size-[16px] items-center justify-center rounded-[4px] border border-[#8696a0] text-[#54656f] align-[-3px]"
                  >
                    <svg viewBox="0 0 24 24" className="size-[10px]" fill="currentColor">
                      <circle cx="12" cy="5" r="2.2" />
                      <circle cx="12" cy="12" r="2.2" />
                      <circle cx="12" cy="19" r="2.2" />
                    </svg>
                  </span>
                  {' · On iPhone tap Settings '}
                  <span
                    aria-hidden="true"
                    className="mx-0.5 inline-flex size-[16px] items-center justify-center rounded-[4px] border border-[#8696a0] text-[#54656f] align-[-3px]"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="size-[11px]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                    >
                      <circle cx="12" cy="12" r="3" />
                      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                    </svg>
                  </span>
                </span>
              </li>

              <li className="relative flex items-start gap-3 py-1.5 text-[13.5px] leading-[1.42] text-[#111b21] after:absolute after:top-[28px] after:left-[10.5px] after:h-[18px] after:w-[1px] after:bg-[#cbd2d9]">
                <span className="z-10 mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border border-[#aebac1] bg-white text-[11.5px] font-medium text-[#3b4a54]">
                  3
                </span>
                <span>
                  Tap <strong>Linked devices</strong>, then <strong>Link device</strong>
                </span>
              </li>

              <li className="relative flex items-start gap-3 py-1.5 text-[13.5px] leading-[1.42] text-[#111b21]">
                <span className="z-10 mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full border border-[#aebac1] bg-white text-[11.5px] font-medium text-[#3b4a54]">
                  4
                </span>
                <span>
                  Tap <strong>Link with phone number instead</strong> and enter this code on your phone
                </span>
              </li>
            </ol>

            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={openQrLogin}
                className="inline-flex cursor-pointer items-center gap-1 text-[14.5px] font-medium text-[#008069] underline underline-offset-[3px]"
              >
                <span>Log in with QR code</span>
                <span aria-hidden="true">&gt;</span>
              </button>

              <span className="inline-flex items-center gap-1.5 text-xs text-[#54656f]">
                <Loader2 className="size-3.5 animate-spin text-[#008069]" />
                {copied ? 'Copied' : 'Waiting…'}
              </span>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit}>
            <div className="mb-6 text-center">
              <h2 className="mb-2 text-[24px] font-normal tracking-[-0.2px] text-[#111b21]">
                Enter phone number
              </h2>
              <p className="text-[14px] text-[#54656f]">
                Select a country and enter your phone number.
              </p>
            </div>

            <div className="mb-6 flex flex-col gap-3.5">
              <CountrySelect
                value={selectedCountry}
                onChange={setSelectedCountry}
                open={dropdownOpen}
                onOpenChange={setDropdownOpen}
              />

              <div className="flex h-[50px] w-full items-center gap-2 rounded-full border border-[#8696a0] bg-white px-[18px] transition-colors focus-within:border-[#008069] focus-within:shadow-[0_0_0_1px_#008069]">
                <span className="shrink-0 text-[15px] text-[#111b21] select-none">
                  {selectedCountry.dial}
                </span>
                <input
                  id="pair-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full flex-1 border-none bg-transparent text-[15px] text-[#111b21] outline-none placeholder:text-[#8696a0]"
                />
              </div>
            </div>

            <div className="flex flex-col items-center">
              <button
                type="submit"
                disabled={submitting || !phone.trim()}
                className="mb-5 inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-[#008069] px-6 py-2.5 text-[14.5px] font-medium text-white transition-colors hover:bg-[#017561] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {submitting && <Loader2 className="size-4 animate-spin" />}
                Next
              </button>

              <button
                type="button"
                onClick={openQrLogin}
                className="inline-flex cursor-pointer items-center gap-1 text-[14.5px] font-medium text-[#008069] underline underline-offset-[3px]"
              >
                <span>Log in with QR code</span>
                <span aria-hidden="true">&gt;</span>
              </button>

              {phoneError && (
                <p className="mt-2.5 text-center text-[12.5px] text-[#d93025]">
                  {phoneError}
                </p>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

import { useState, type FormEvent } from 'react'
import {
  BarChart2,
  Calendar,
  Camera,
  Contact,
  CreditCard,
  FileText,
  Image as ImageIcon,
  MapPin,
  Plus,
  Store,
  X,
  Zap,
} from 'lucide-react'
import {
  sendContact,
  sendFile,
  sendImage,
  sendLocation,
  sendPoll,
} from '@/api/send'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useActionMutation } from '@/hooks/use-action-mutation'
import { useRecipientJid } from '@/stores/recipient'
import { ScheduleFields } from '@/features/send/schedule-fields'
import { useScheduleDraft } from '@/features/send/use-schedule-draft'
import { cn } from '@/lib/utils'

export type ComposerTrayActionId =
  | 'document'
  | 'camera'
  | 'gallery'
  | 'payments'
  | 'catalogue'
  | 'quick-reply'
  | 'location'
  | 'contact'
  | 'poll'
  | 'event'

interface TrayItemConfig {
  id: ComposerTrayActionId
  label: string
  icon: typeof FileText
  iconWrapClass: string
  badge?: string
}

const TRAY_ITEMS: TrayItemConfig[] = [
  {
    id: 'document',
    label: 'Document',
    icon: FileText,
    iconWrapClass: 'bg-indigo-500/20 text-indigo-400 border-indigo-400/25',
  },
  {
    id: 'camera',
    label: 'Camera',
    icon: Camera,
    iconWrapClass: 'bg-rose-500/20 text-rose-400 border-rose-400/25',
  },
  {
    id: 'gallery',
    label: 'Gallery',
    icon: ImageIcon,
    iconWrapClass: 'bg-purple-500/20 text-purple-400 border-purple-400/25',
  },
  {
    id: 'payments',
    label: 'Payments',
    icon: CreditCard,
    iconWrapClass: 'bg-teal-500/20 text-teal-400 border-teal-400/25',
  },
  {
    id: 'catalogue',
    label: 'Catalogue',
    icon: Store,
    iconWrapClass: 'bg-emerald-500/20 text-emerald-400 border-emerald-400/25',
    badge: 'New',
  },
  {
    id: 'quick-reply',
    label: 'Quick Reply',
    icon: Zap,
    iconWrapClass: 'bg-amber-500/20 text-amber-400 border-amber-400/25',
  },
  {
    id: 'location',
    label: 'Location',
    icon: MapPin,
    iconWrapClass: 'bg-green-500/20 text-green-400 border-green-400/25',
  },
  {
    id: 'contact',
    label: 'Contact',
    icon: Contact,
    iconWrapClass: 'bg-sky-500/20 text-sky-400 border-sky-400/25',
  },
  {
    id: 'poll',
    label: 'Poll',
    icon: BarChart2,
    iconWrapClass: 'bg-orange-500/20 text-orange-400 border-orange-400/25',
  },
  {
    id: 'event',
    label: 'Event',
    icon: Calendar,
    iconWrapClass: 'bg-pink-500/20 text-pink-400 border-pink-400/25',
  },
]

const QUICK_REPLIES = [
  'Nipo hewani sasa hivi.',
  'Asante sana kwa taarifa!',
  'Nitakujibu baada ya dakika chache.',
  'Sawa, imeeleweka vizuri.',
]

function TrayMediaForm({
  mode,
  phone,
  onDone,
}: {
  mode: 'document' | 'camera' | 'gallery'
  phone: string
  onDone: () => void
}) {
  const [file, setFile] = useState<File | undefined>(undefined)
  const [fileUrl, setFileUrl] = useState('')
  const [caption, setCaption] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const isFile = mode === 'document'
  const mutation = useActionMutation(isFile ? sendFile : sendImage, {
    successMessage: (r) =>
      r.schedule_id ? r.status : isFile ? 'Document sent' : 'Image sent',
    onSuccess: () => {
      setFile(undefined)
      setFileUrl('')
      setCaption('')
      reset()
      onDone()
    },
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!phone) return
    mutation.mutate({
      phone,
      file,
      fileUrl: fileUrl.trim() || undefined,
      caption: caption.trim() || undefined,
      ...draft,
    })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-sm font-semibold text-[#25d366] capitalize">{mode}</span>
        <button
          type="button"
          onClick={onDone}
          className="rounded-full px-2.5 py-0.5 text-xs text-[#9aa0a6] hover:bg-white/10 hover:text-white"
        >
          Back
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-[#d1d7db]">
          {isFile ? 'Select file' : 'Select image'}
        </Label>
        <Input
          type="file"
          accept={isFile ? '*/*' : 'image/*'}
          capture={mode === 'camera' ? 'environment' : undefined}
          onChange={(e) => setFile(e.target.files?.[0])}
          className="border-white/15 bg-[#0b141a] text-xs text-white"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-[#d1d7db]">Or URL</Label>
        <Input
          value={fileUrl}
          onChange={(e) => setFileUrl(e.target.value)}
          placeholder="https://..."
          className="border-white/15 bg-[#0b141a] text-white"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-[#d1d7db]">Caption</Label>
        <Input
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Optional caption..."
          className="border-white/15 bg-[#0b141a] text-white"
        />
      </div>

      <ScheduleFields draft={draft} patch={patch} />

      <Button
        type="submit"
        disabled={mutation.isPending || !phone || (!file && !fileUrl.trim())}
        className="bg-[#25d366] text-[#0b141a] hover:bg-[#2ee573]"
      >
        {mutation.isPending ? 'Sending...' : `Send ${mode}`}
      </Button>
    </form>
  )
}

function TrayLocationForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendLocation, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Location sent'),
    onSuccess: () => {
      setLatitude('')
      setLongitude('')
      reset()
      onDone()
    },
  })

  const fillCurrentLocation = () => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(String(pos.coords.latitude))
      setLongitude(String(pos.coords.longitude))
    })
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!phone || !latitude.trim() || !longitude.trim()) return
    mutation.mutate({
      phone,
      latitude: latitude.trim(),
      longitude: longitude.trim(),
      ...draft,
    })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-sm font-semibold text-[#25d366]">Location</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fillCurrentLocation}
            className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-[#25d366] hover:bg-white/15"
          >
            Use GPS
          </button>
          <button
            type="button"
            onClick={onDone}
            className="rounded-full px-2.5 py-0.5 text-xs text-[#9aa0a6] hover:bg-white/10 hover:text-white"
          >
            Back
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-[#d1d7db]">Latitude</Label>
          <Input
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            placeholder="-6.7924"
            required
            className="border-white/15 bg-[#0b141a] text-white"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label className="text-xs text-[#d1d7db]">Longitude</Label>
          <Input
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            placeholder="39.2083"
            required
            className="border-white/15 bg-[#0b141a] text-white"
          />
        </div>
      </div>

      <ScheduleFields draft={draft} patch={patch} />

      <Button
        type="submit"
        disabled={mutation.isPending || !phone}
        className="bg-[#25d366] text-[#0b141a] hover:bg-[#2ee573]"
      >
        {mutation.isPending ? 'Sending...' : 'Send location'}
      </Button>
    </form>
  )
}

function TrayContactForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendContact, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Contact sent'),
    onSuccess: () => {
      setContactName('')
      setContactPhone('')
      reset()
      onDone()
    },
  })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!phone || !contactName.trim() || !contactPhone.trim()) return
    mutation.mutate({
      phone,
      contact_name: contactName.trim(),
      contact_phone: contactPhone.trim(),
      ...draft,
    })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-sm font-semibold text-[#25d366]">Contact</span>
        <button
          type="button"
          onClick={onDone}
          className="rounded-full px-2.5 py-0.5 text-xs text-[#9aa0a6] hover:bg-white/10 hover:text-white"
        >
          Back
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <Label className="text-xs text-[#d1d7db]">Contact name</Label>
        <Input
          value={contactName}
          onChange={(e) => setContactName(e.target.value)}
          placeholder="Full name"
          required
          className="border-white/15 bg-[#0b141a] text-white"
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label className="text-xs text-[#d1d7db]">Contact phone</Label>
        <Input
          value={contactPhone}
          onChange={(e) => setContactPhone(e.target.value)}
          placeholder="2557..."
          required
          className="border-white/15 bg-[#0b141a] text-white"
        />
      </div>

      <ScheduleFields draft={draft} patch={patch} />

      <Button
        type="submit"
        disabled={mutation.isPending || !phone}
        className="bg-[#25d366] text-[#0b141a] hover:bg-[#2ee573]"
      >
        {mutation.isPending ? 'Sending...' : 'Send contact'}
      </Button>
    </form>
  )
}

function TrayPollForm({
  phone,
  onDone,
}: {
  phone: string
  onDone: () => void
}) {
  const [question, setQuestion] = useState('')
  const [options, setOptions] = useState<string[]>(['', ''])
  const [maxAnswer, setMaxAnswer] = useState(1)
  const { draft, patch, reset } = useScheduleDraft()

  const mutation = useActionMutation(sendPoll, {
    successMessage: (r) => (r.schedule_id ? r.status : 'Poll sent'),
    onSuccess: () => {
      setQuestion('')
      setOptions(['', ''])
      setMaxAnswer(1)
      reset()
      onDone()
    },
  })

  const setOption = (idx: number, val: string) =>
    setOptions((prev) => prev.map((item, i) => (i === idx ? val : item)))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean)
    if (!phone || !question.trim() || cleanOptions.length < 2) return
    mutation.mutate({
      phone,
      question: question.trim(),
      options: cleanOptions,
      max_answer: maxAnswer,
      ...draft,
    })
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-white/10 pb-2">
        <span className="text-sm font-semibold text-[#25d366]">Poll</span>
        <button
          type="button"
          onClick={onDone}
          className="rounded-full px-2.5 py-0.5 text-xs text-[#9aa0a6] hover:bg-white/10 hover:text-white"
        >
          Back
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <Label className="text-xs text-[#d1d7db]">Question</Label>
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question..."
          required
          className="border-white/15 bg-[#0b141a] text-white"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label className="text-xs text-[#d1d7db]">Options</Label>
        {options.map((opt, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <Input
              value={opt}
              onChange={(e) => setOption(idx, e.target.value)}
              placeholder={`Option ${idx + 1}`}
              className="border-white/15 bg-[#0b141a] text-white"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={options.length <= 2}
              onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
            >
              <X className="size-4" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOptions((prev) => [...prev, ''])}
          className="self-start border-white/15 text-white hover:bg-white/10"
        >
          <Plus className="size-4" />
          Add option
        </Button>
      </div>

      <div className="flex flex-col gap-1">
        <Label className="text-xs text-[#d1d7db]">Max answers</Label>
        <Input
          type="number"
          min={1}
          value={maxAnswer}
          onChange={(e) => setMaxAnswer(Number(e.target.value) || 1)}
          className="border-white/15 bg-[#0b141a] text-white"
        />
      </div>

      <ScheduleFields draft={draft} patch={patch} />

      <Button
        type="submit"
        disabled={mutation.isPending || !phone}
        className="bg-[#25d366] text-[#0b141a] hover:bg-[#2ee573]"
      >
        {mutation.isPending ? 'Sending...' : 'Send poll'}
      </Button>
    </form>
  )
}

interface ComposerAttachmentTrayProps {
  open: boolean
  onClose: () => void
  onSelect: (action: ComposerTrayActionId) => void
  recipientJid?: string
  onInsertQuickReply?: (text: string) => void
}

export function ComposerAttachmentTray({
  open,
  onClose,
  onSelect,
  recipientJid,
  onInsertQuickReply,
}: ComposerAttachmentTrayProps) {
  const storeJid = useRecipientJid()
  const targetPhone = recipientJid || storeJid
  const [activeTool, setActiveTool] = useState<ComposerTrayActionId | null>(null)

  if (!open) return null

  const closeAll = () => {
    setActiveTool(null)
    onClose()
  }

  const handlePick = (id: ComposerTrayActionId) => {
    onSelect(id)
    if (
      id === 'document' ||
      id === 'camera' ||
      id === 'gallery' ||
      id === 'location' ||
      id === 'contact' ||
      id === 'poll' ||
      id === 'quick-reply'
    ) {
      setActiveTool(id)
    }
  }

  return (
    <div className="relative shrink-0 border-t border-white/10 bg-[#111b21] px-4 pb-3 pt-2 text-white">
      <div className="mb-2 flex items-center justify-between">
        <span className="mx-auto h-1 w-9 rounded-full bg-white/20" />
        <button
          type="button"
          onClick={closeAll}
          aria-label="Close panel"
          className="absolute right-3 top-2 flex h-7 w-7 items-center justify-center rounded-full text-[#9aa0a6] transition hover:bg-white/10 hover:text-white"
        >
          <X className="size-4" />
        </button>
      </div>

      {activeTool === null && (
        <div className="grid grid-cols-5 gap-y-3 pt-1">
          {TRAY_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePick(item.id)}
                className="group relative flex flex-col items-center gap-1.5 text-center transition hover:opacity-95"
              >
                {item.badge && (
                  <span className="absolute -top-2 right-1 z-10 rounded-full bg-[#25d366] px-1.5 py-0.5 text-[10px] leading-none font-bold text-[#0b141a]">
                    {item.badge}
                  </span>
                )}
                <span
                  className={cn(
                    'flex h-11 w-11 items-center justify-center rounded-full border transition-transform group-hover:scale-105',
                    item.iconWrapClass,
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className="text-[11px] leading-tight text-[#d1d7db]">{item.label}</span>
              </button>
            )
          })}
        </div>
      )}

      {activeTool !== null && (
        <div className="max-h-72 overflow-y-auto pr-1 pt-1">
          {(activeTool === 'document' ||
            activeTool === 'camera' ||
            activeTool === 'gallery') && (
            <TrayMediaForm mode={activeTool} phone={targetPhone} onDone={() => setActiveTool(null)} />
          )}

          {activeTool === 'location' && (
            <TrayLocationForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          )}

          {activeTool === 'contact' && (
            <TrayContactForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          )}

          {activeTool === 'poll' && (
            <TrayPollForm phone={targetPhone} onDone={() => setActiveTool(null)} />
          )}

          {activeTool === 'quick-reply' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-sm font-semibold text-[#25d366]">Quick Reply</span>
                <button
                  type="button"
                  onClick={() => setActiveTool(null)}
                  className="rounded-full px-2.5 py-0.5 text-xs text-[#9aa0a6] hover:bg-white/10 hover:text-white"
                >
                  Back
                </button>
              </div>
              {QUICK_REPLIES.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => {
                    onInsertQuickReply?.(reply)
                    closeAll()
                  }}
                  className="rounded-xl border border-white/10 bg-[#0b141a] px-3 py-2 text-left text-sm text-[#e4e6eb] hover:border-[#25d366]/50 hover:bg-white/5"
                >
                  {reply}
                </button>
              ))}
            </div>
          )}

          {(activeTool === 'payments' ||
            activeTool === 'catalogue' ||
            activeTool === 'event') && (
            <div className="flex flex-col gap-2 py-2 text-sm text-[#9aa0a6]">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="font-semibold text-white capitalize">{activeTool}</span>
                <button
                  type="button"
                  onClick={() => setActiveTool(null)}
                  className="rounded-full px-2.5 py-0.5 text-xs text-[#9aa0a6] hover:bg-white/10 hover:text-white"
                >
                  Back
                </button>
              </div>
              <p>
                Endpoint ya <span className="font-mono text-[#e4e6eb]">{activeTool}</span> haipo
                kwenye <span className="font-mono text-[#e4e6eb]">src/api/send.ts</span> bado.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

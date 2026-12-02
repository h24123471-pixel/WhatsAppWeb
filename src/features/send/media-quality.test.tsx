import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TestRenderer, { act } from 'react-test-renderer'
import { describe, expect, it, vi } from 'vitest'
import { SendImageForm } from './send-image-form'
import { SendVideoForm } from './send-video-form'

vi.mock('../stores/recipient', () => ({
  useRecipientJid: () => '255700000000@s.whatsapp.net',
}))

vi.mock('../hooks/use-action-mutation', () => ({
  useActionMutation: () => ({
    mutate: vi.fn(),
    isPending: false,
    data: undefined,
  }),
}))

vi.mock('./use-schedule-draft', () => ({
  useScheduleDraft: () => ({
    draft: {},
    patch: vi.fn(),
    reset: vi.fn(),
  }),
}))

vi.mock('./use-allow-reshare', () => ({
  useAllowReshare: () => ({
    statusRecipient: false,
    allowReshare: false,
    setAllowReshare: vi.fn(),
  }),
}))

function renderTree(node: ReactNode) {
  const client = new QueryClient()
  let renderer!: TestRenderer.ReactTestRenderer
  act(() => {
    renderer = TestRenderer.create(
      <QueryClientProvider client={client}>{node}</QueryClientProvider>,
    )
  })
  return renderer
}

function collectTexts(renderer: TestRenderer.ReactTestRenderer): string[] {
  return renderer.root
    .findAll((instance) => typeof instance.children?.[0] === 'string')
    .flatMap((instance) => instance.children.filter((c): c is string => typeof c === 'string'))
}

describe('media quality controls', () => {
  it('renders media quality label and description on image form', () => {
    const tree = renderTree(<SendImageForm />)
    const texts = collectTexts(tree)

    expect(texts).toContain('Media quality')
    expect(texts).toContain('Optimized for smaller uploads.')
    tree.unmount()
  })

  it('offers media quality when sending a video', () => {
    const tree = renderTree(<SendVideoForm />)
    const texts = collectTexts(tree)

    expect(texts).toContain('Media quality')
    tree.unmount()
  })
})

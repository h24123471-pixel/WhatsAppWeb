import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TestRenderer, { act } from 'react-test-renderer'
import { describe, expect, it } from 'vitest'
import type { AppInfo } from '../../api/types'
import { scopedQueryKey } from '../../lib/private-query'
import { ScheduleFields } from './schedule-fields'
import { atTime, rezone } from './use-schedule-draft'

const noop = () => {}

/** Renders with `/app/info` already cached, the way the app sees it once connected. */
function renderTree(node: ReactNode, info: Partial<AppInfo> = { scheduled_sends: true }) {
  const client = new QueryClient()
  client.setQueryData(scopedQueryKey(['app-info'], null), info)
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

function collectInputValues(renderer: TestRenderer.ReactTestRenderer): string[] {
  return renderer.root
    .findAll((instance) => typeof instance.props?.value === 'string')
    .map((instance) => String(instance.props.value))
}

describe('schedule panel', () => {
  it('renders nothing when the server does not advertise scheduled sends', () => {
    const tree = renderTree(
      <ScheduleFields
        draft={{ scheduled_at: '2030-01-01T09:00:00.000Z', timezone: 'UTC', recurrence: 'once' }}
        patch={noop}
      />,
      {},
    )
    expect(tree.toJSON()).toBeNull()
    tree.unmount()
  })

  it('stays collapsed while the draft carries no scheduled time', () => {
    const tree = renderTree(
      <ScheduleFields draft={{ timezone: 'UTC', recurrence: 'once' }} patch={noop} />,
    )
    const texts = collectTexts(tree)
    expect(texts).toContain('Send later or repeat')
    expect(texts).not.toContain('First send')
    tree.unmount()
  })

  it('expands when the draft carries a scheduled time', () => {
    const tree = renderTree(
      <ScheduleFields
        draft={{ scheduled_at: '2030-01-01T09:00:00.000Z', timezone: 'UTC', recurrence: 'once' }}
        patch={noop}
      />,
    )
    expect(collectTexts(tree)).toContain('First send')
    tree.unmount()
  })

  it('shows the scheduled time in the chosen timezone', () => {
    const tree = renderTree(
      <ScheduleFields
        draft={{
          scheduled_at: '2030-01-01T02:00:00.000Z',
          timezone: 'America/New_York',
          recurrence: 'once',
        }}
        patch={noop}
      />,
    )
    expect(collectInputValues(tree)).toContain('21:00')
    tree.unmount()
  })

  it('hides the repeat limits for a one-time send', () => {
    const tree = renderTree(
      <ScheduleFields
        draft={{ scheduled_at: '2030-01-01T09:00:00.000Z', timezone: 'UTC', recurrence: 'once' }}
        patch={noop}
      />,
    )
    const texts = collectTexts(tree)
    expect(texts).not.toContain('Occurrences (optional)')
    expect(texts).not.toContain('End date (optional)')
    expect(texts).toContain('Timezone')
    tree.unmount()
  })

  it('offers the repeat limits with an explanation once the send recurs', () => {
    const tree = renderTree(
      <ScheduleFields
        draft={{ scheduled_at: '2030-01-01T09:00:00.000Z', timezone: 'UTC', recurrence: 'daily' }}
        patch={noop}
      />,
    )
    const texts = collectTexts(tree)
    expect(texts).toContain('Occurrences (optional)')
    expect(texts).toContain('End date (optional)')
    expect(texts).toContain('What are occurrences?')
    tree.unmount()
  })
})

describe('zoned schedule times', () => {
  it('reads a picked time in the chosen zone, whatever the zone', () => {
    const winter = new Date('2030-01-15T12:00:00.000Z')
    const summer = new Date('2030-07-15T12:00:00.000Z')
    expect(atTime(winter, 9, 0, 'America/New_York').toISOString()).toBe('2030-01-15T14:00:00.000Z')
    expect(atTime(summer, 9, 0, 'America/New_York').toISOString()).toBe('2030-07-15T13:00:00.000Z')
  })

  it('keeps the calendar day the zone shows, not the UTC one', () => {
    // 03:00Z on the 15th is still the evening of the 14th in New York.
    const day = new Date('2030-01-15T03:00:00.000Z')
    expect(atTime(day, 9, 0, 'America/New_York').toISOString()).toBe('2030-01-14T14:00:00.000Z')
  })

  it('keeps the wall-clock time when the timezone changes', () => {
    // 09:00 in Jakarta becomes 09:00 in New York.
    expect(rezone('2030-01-15T02:00:00.000Z', 'Asia/Jakarta', 'America/New_York')).toBe(
      '2030-01-15T14:00:00.000Z',
    )
    expect(rezone(undefined, 'Asia/Jakarta', 'America/New_York')).toBeUndefined()
  })
})

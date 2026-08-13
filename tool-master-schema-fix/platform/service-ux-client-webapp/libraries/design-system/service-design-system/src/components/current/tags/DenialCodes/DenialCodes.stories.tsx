import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, waitFor, within } from 'storybook/test'
import { TooltipSurface } from '@/service-design-system/components/ui/tooltip'
import {
  type DenialCodeItem,
  DenialCodeLink,
  DenialCodes,
  DenialCodesTooltipContent
} from './DenialCodes'

const sampleCodes: DenialCodeItem[] = [
  {
    code: 'CO16',
    count: 2,
    description:
      'Claim/service lacks information or has submission/billing error(s) needed for adjudication.'
  },
  {
    code: 'CO97',
    description:
      'The benefit for this service is included in the payment/allowance for another service already adjudicated.'
  },
  {
    code: 'M51',
    description: 'Missing/incomplete/invalid procedure code(s).'
  },
  {
    code: 'N130',
    description:
      'Consult plan benefit documents/guidelines for information about restrictions for this service.'
  }
]

const manyCodes: DenialCodeItem[] = [
  ...sampleCodes,
  {
    code: 'CO45',
    description: 'Charge exceeds fee schedule/maximum allowable.'
  },
  { code: 'CO18', description: 'Exact duplicate claim/service.' },
  { code: 'PR1', description: 'Deductible amount.' },
  { code: 'PR2', description: 'Coinsurance amount.' }
]

export default {
  component: DenialCodes,
  parameters: { layout: 'centered' }
} satisfies Meta<typeof DenialCodes>

type Story = StoryObj<typeof DenialCodes>

/**
 * `DenialCodes` is a thin mapper over `BasicTagGroup`: it owns the code → colour
 * mapping and the "(n)" duplicate label, and forwards the description as the
 * per-tag tooltip. The tooltip/overflow interaction behaviour is covered by the
 * `BasicTagGroup` stories.
 */

/** Even a single code is rendered as a group. */
export const SingleCode = {
  args: {
    items: [sampleCodes[0]],
    'aria-label': 'Denial codes'
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole('row')).toHaveLength(1)
  }
} satisfies Story

/** Several codes in one group; duplicates show a "(n)" count inside the tag. */
export const MultipleCodes = {
  args: {
    items: sampleCodes,
    'aria-label': 'Denial codes'
  },
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole('grid', {
      name: 'Denial codes'
    })
    await expect(within(group).getAllByRole('row')).toHaveLength(
      sampleCodes.length
    )
    await expect(group).toHaveTextContent('CO16')
    await expect(group).toHaveTextContent('(2)')
  }
} satisfies Story

/**
 * `dimmed` renders every code as a neutral `outline` tag instead of its
 * code-derived colour — for de-emphasised contexts such as an expired claim row,
 * where the red/yellow coding would draw undue attention.
 */
export const Dimmed = {
  args: {
    items: sampleCodes,
    dimmed: true,
    'aria-label': 'Denial codes'
  }
} satisfies Story

/**
 * More codes than `maxVisible` collapse the remainder into a "+M" overflow
 * tooltip. With no translation provider configured, the overflow trigger falls
 * back to the default "Show N more denial codes" accessible label.
 */
export const WithOverflow = {
  args: {
    items: manyCodes,
    maxVisible: 5,
    'aria-label': 'Denial codes'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // 5 visible tags + the "+3" overflow tag, all arrow-navigable (no button).
    const rows = canvas.getAllByRole('row')
    await expect(rows).toHaveLength(6)
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument()
    await expect(rows[rows.length - 1]).toHaveTextContent('+3')
  }
} satisfies Story

/** Static variant with descriptions renders an aligned "tag | description" grid (used inside the overflow tooltip). */
export const StaticWithDescriptions = {
  args: {
    items: sampleCodes,
    isInteractive: false,
    'aria-label': 'Denial codes'
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText(
        'Missing/incomplete/invalid procedure code(s).'
      )
    ).toBeVisible()
  }
} satisfies Story

/** Static variant without descriptions simply wraps the tags. */
export const StaticInline = {
  args: {
    items: sampleCodes.map(({ code, count }) => ({ code, count })),
    isInteractive: false,
    'aria-label': 'Denial codes'
  }
} satisfies Story

/**
 * `DenialCodesTooltipContent` is the exact content the "+N" overflow tooltip
 * renders, exported so external tooltip hosts (e.g. a data-grid's
 * `tooltipComponent`) can present any set of codes identically — tags aligned
 * with their descriptions when present. `TooltipSurface` supplies the same
 * chrome as the real tooltip for hosts that position their own popups.
 */
export const TooltipContent = {
  render: () => (
    <TooltipSurface>
      <DenialCodesTooltipContent items={sampleCodes} />
    </TooltipSurface>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Static content: every tag plus its description, nothing focusable.
    await expect(canvas.queryAllByRole('row')).toHaveLength(0)
    await expect(canvas.getByText('CO16')).toBeVisible()
    await expect(
      canvas.getByText('Missing/incomplete/invalid procedure code(s).')
    ).toBeVisible()
  }
} satisfies Story

/**
 * Static groups support a numeric `maxVisible` too: the remainder collapses into
 * a plain, non-focusable "+N" pill with no tooltip of its own — hosts like
 * data-grid cells provide their own tooltip over the whole cell.
 */
export const StaticWithMaxVisible = {
  args: {
    items: manyCodes.map(({ code, count }) => ({ code, count })),
    isInteractive: false,
    maxVisible: 2,
    'aria-label': 'Denial codes'
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Static tags are plain spans — nothing focusable, no collection rows.
    await expect(canvas.queryAllByRole('row')).toHaveLength(0)
    await expect(canvas.getByText('CO16')).toBeVisible()
    await expect(canvas.getByText('+6')).toBeVisible()
    await expect(canvas.queryByText('PR2')).not.toBeInTheDocument()
  }
} satisfies Story

/**
 * Static groups support `maxVisible="auto"` too: the visible tags size to the
 * available width with a "+N" pill for the rest, so a constrained host (e.g. a
 * data-grid cell) never wraps to a second line.
 */
export const StaticAutoOverflow = {
  render: () => (
    <div style={{ width: 150 }}>
      <DenialCodes
        isInteractive={false}
        maxVisible="auto"
        items={manyCodes.map(({ code, count }) => ({ code, count }))}
        aria-label="Denial codes"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Wait for truncation: a "+N" pill appears and the last code is hidden.
    // (The aria-hidden element is the off-layout measurement copy.)
    await waitFor(() => {
      const pills = canvas
        .getAllByText(/^\+\d+$/)
        .filter(pill => pill.closest('[aria-hidden]') === null)
      expect(pills).toHaveLength(1)
    })
    await expect(canvas.getByText('CO16')).toBeVisible()
    await expect(canvas.queryByText('PR2')).not.toBeInTheDocument()
    // Everything fits on a single line — tags never wrap. (Exclude the hidden
    // aria-hidden measurement copy of the "+N" pill.)
    const tags = canvas
      .getAllByTestId('tag--container')
      .filter(tag => tag.closest('[aria-hidden]') === null)
    const tops = new Set(
      tags.map(tag => Math.round(tag.getBoundingClientRect().top))
    )
    expect(tops.size).toBe(1)
  }
} satisfies Story

/**
 * `DenialCodeLink` renders a single code as a link — the whole tag is the link,
 * with the external-link icon placed inside the tag. `isExternal` opens it in a
 * new tab.
 */
export const ExternalLinkCode = {
  render: () => (
    <DenialCodeLink
      code="N115"
      href="https://example.com/denial-codes/N115"
      isExternal
    />
  ),
  play: async ({ canvasElement }) => {
    const link = within(canvasElement).getByRole('link', { name: 'N115' })
    await expect(link).toHaveAttribute(
      'href',
      'https://example.com/denial-codes/N115'
    )
    await expect(link).toHaveAttribute('target', '_blank')
    // The external-link icon is rendered inside the tag, not as a sibling.
    await expect(link.querySelector('[data-variant] svg')).not.toBeNull()
  }
} satisfies Story

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BasicTag, EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { DataGridMultiTagCell, type TagItem } from './DataGridMultiTagCell'

// Under `maxVisible="auto"` BasicTagGroup always renders a hidden, aria-hidden
// "+N" copy off-layout to measure the overflow pill's width. Assert that no
// *visible* overflow pill is present: any "+N" text found must live inside that
// aria-hidden measurement copy.
function expectNoVisibleOverflowPill(): void {
  for (const pill of screen.queryAllByText(/^\+\d+$/)) {
    expect(pill.closest('[aria-hidden="true"]')).not.toBeNull()
  }
}

// ---------------------------------------------------------------------------
// Classic API — explicit renderTag + getItemLabel
// ---------------------------------------------------------------------------
interface TestTagItem {
  id: string
  label: string
}

const testItems: TestTagItem[] = [
  { id: 'alpha', label: 'Alpha' },
  { id: 'beta', label: 'Beta' },
  { id: 'gamma', label: 'Gamma' }
]

function getItemLabel(item: TestTagItem): string {
  return item.label
}

function renderTag(item: TestTagItem) {
  return (
    <BasicTag key={item.id} textValue={item.label} shape="pill">
      {item.label}
    </BasicTag>
  )
}

describe('DataGridMultiTagCell', () => {
  it('renders every tag inline under the auto default when width is unmeasurable', () => {
    // `maxVisible` defaults to `'auto'`, which sizes the visible tags to the
    // column width at runtime. There is no layout in jsdom, so the width-based
    // overflow safely falls back to showing every tag (no visible "+n" pill).
    render(
      <DataGridMultiTagCell
        items={testItems}
        getItemLabel={getItemLabel}
        renderTag={renderTag}
      />
    )

    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText('Gamma')).toBeInTheDocument()
    expectNoVisibleOverflowPill()
  })

  it('honors a fixed visible tag count', () => {
    render(
      <DataGridMultiTagCell
        items={testItems}
        getItemLabel={getItemLabel}
        renderTag={renderTag}
        maxVisible={2}
      />
    )

    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText('+1')).toBeInTheDocument()
    expect(screen.queryByText('Gamma')).not.toBeInTheDocument()
  })

  it('renders the fallback when there are no items', () => {
    render(
      <DataGridMultiTagCell
        items={[]}
        getItemLabel={getItemLabel}
        renderTag={renderTag}
        fallback={<span>No tags</span>}
      />
    )

    expect(screen.getByText('No tags')).toBeInTheDocument()
  })

  it('renders the standard empty value when no fallback is provided', () => {
    render(
      <DataGridMultiTagCell
        items={[]}
        getItemLabel={getItemLabel}
        renderTag={renderTag}
      />
    )

    expect(screen.getByText(EMPTY_VALUE_DISPLAY)).toBeInTheDocument()
  })

  it('owns no tooltip trigger — the column provides the tooltip', () => {
    render(
      <DataGridMultiTagCell
        items={testItems}
        getItemLabel={getItemLabel}
        renderTag={renderTag}
      />
    )

    // The old ContextHelp wrapper rendered a trigger button; the cell no longer does.
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

// ---------------------------------------------------------------------------
// TagItem API — zero-boilerplate: no renderTag / getItemLabel needed
// ---------------------------------------------------------------------------
const tagItems: TagItem[] = [
  { label: 'Alpha', variant: 'light', shape: 'pill' },
  { label: 'Beta', variant: 'muted', shape: 'pill' },
  { label: 'Gamma', variant: 'success', shape: 'pill' }
]

describe('DataGridMultiTagCell — TagItem (zero-boilerplate)', () => {
  it('renders tags from label without renderTag or getItemLabel', () => {
    render(<DataGridMultiTagCell items={tagItems} />)

    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText('Gamma')).toBeInTheDocument()
    expectNoVisibleOverflowPill()
  })

  it('renders fallback when the TagItem list is empty', () => {
    const noItems: TagItem[] = []

    render(
      <DataGridMultiTagCell items={noItems} fallback={<span>Empty</span>} />
    )

    expect(screen.getByText('Empty')).toBeInTheDocument()
  })
})

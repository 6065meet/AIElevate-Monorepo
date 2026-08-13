import { render, screen } from '@testing-library/react'
import type { ICellRendererParams, ITooltipParams } from 'ag-grid-community'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'
import { DataGridMultiTagTooltip } from './DataGridMultiTagTooltip'
import { multiTagColumn, stringTagColumn } from './multiTagColumn'
import type { TagItem } from './multiTagShared'

interface Row {
  tags: string[]
}

const row: Row = { tags: ['Alpha', 'Beta', 'Gamma'] }

function toItems(tags: string[]): TagItem[] {
  return tags.map(label => ({ label, variant: 'light' }))
}

// ag-grid's params interfaces carry many required fields the helpers under test
// never read; a cast through unknown is the pragmatic way to build the minimal
// `{ data }` fixture shape, kept in these two typed factories so every test
// shares the same (commented) cast.
function cellParams<TRow>(data: TRow): ICellRendererParams<TRow> {
  return { data } as unknown as ICellRendererParams<TRow>
}

function tooltipParams<TRow>(data: TRow): ITooltipParams<TRow> {
  return { data } as unknown as ITooltipParams<TRow>
}

const noItems: TagItem[] = []

describe('DataGridMultiTagTooltip', () => {
  it('renders every tag', () => {
    render(<DataGridMultiTagTooltip items={toItems(row.tags)} />)

    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Beta')).toBeInTheDocument()
    expect(screen.getByText('Gamma')).toBeInTheDocument()
  })

  it('renders nothing for an empty list', () => {
    const { container } = render(<DataGridMultiTagTooltip items={noItems} />)

    expect(container).toBeEmptyDOMElement()
  })
})

describe('multiTagColumn', () => {
  const col = multiTagColumn<Row, TagItem>({
    field: 'tags',
    getItems: data => toItems(data.tags),
    colDef: { minWidth: 220, sortable: false }
  })

  it('builds a column definition with the field and merged colDef overrides', () => {
    expect(col.field).toBe('tags')
    expect(col.minWidth).toBe(220)
    expect(col.sortable).toBe(false)
  })

  it('wires the cell, tooltip, and value getter', () => {
    // tooltipComponent MUST be a plain function so DataGridFocusTooltip renders
    // the tag-group tooltip on keyboard focus instead of falling back to text.
    // (The cell, by contrast, is an observer/memo so reactive items update.)
    expect(typeof col.tooltipComponent).toBe('function')
    expect(col.cellRenderer).toBeDefined()
    expect(typeof col.tooltipValueGetter).toBe('function')
  })

  it('derives the accessible tooltip value by joining labels', () => {
    const value = col.tooltipValueGetter?.(tooltipParams(row))
    expect(value).toBe('Alpha, Beta, Gamma')
  })

  it('renders the cell tags from getItems', () => {
    render(createElement(col.cellRenderer, cellParams(row)))
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Gamma')).toBeInTheDocument()
  })

  it('renders the tooltip tags from getItems', () => {
    render(createElement(col.tooltipComponent, tooltipParams(row)))
    expect(screen.getByText('Beta')).toBeInTheDocument()
  })
})

describe('stringTagColumn', () => {
  interface StrRow {
    authType: string
  }
  const strRow: StrRow = { authType: ' Microsoft, Google ,SAML ' }

  const col = stringTagColumn<StrRow>({
    field: 'authType',
    getValues: data => data.authType
  })

  it('splits a delimited string into trimmed, non-empty tags', () => {
    render(createElement(col.cellRenderer, cellParams(strRow)))

    expect(screen.getByText('Microsoft')).toBeInTheDocument()
    expect(screen.getByText('Google')).toBeInTheDocument()
    expect(screen.getByText('SAML')).toBeInTheDocument()
  })

  it('joins the split values for the accessible tooltip text', () => {
    const value = col.tooltipValueGetter?.(tooltipParams(strRow))

    expect(value).toBe('Microsoft, Google, SAML')
  })

  it('accepts an array of values and yields an empty cell for nullish input', () => {
    const arrayCol = stringTagColumn<StrRow>({
      field: 'authType',
      getValues: () => ['A', 'B']
    })

    expect(arrayCol.tooltipValueGetter?.(tooltipParams(strRow))).toBe('A, B')

    const emptyCol = stringTagColumn<StrRow>({
      field: 'authType',
      getValues: () => null
    })

    expect(emptyCol.tooltipValueGetter?.(tooltipParams(strRow))).toBe('')
  })
})

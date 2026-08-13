import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Cell, Column, Row, Table, TableBody, TableHeader } from './Table'

describe('Table', () => {
  it('keeps the default rendering path when new props are omitted', () => {
    const html = renderToStaticMarkup(
      <Table>
        <TableHeader>
          <Row>
            <Column>ID</Column>
            <Column>Name</Column>
          </Row>
        </TableHeader>
        <TableBody>
          <Row>
            <Cell>1</Cell>
            <Cell>Alex Rivera</Cell>
          </Row>
        </TableBody>
      </Table>
    )

    expect(html).toContain('data-layout="auto"')
    expect(html).toContain('data-responsive-mode="scroll"')
    expect(html).toContain('data-variant="default"')
    expect(html).toContain('ailevate-table')
    expect(html).toContain('overflow-auto')
    expect(html).not.toContain('sr-only')
    expect(html).toContain('px-[var(--table-cell-padding-inline)]')
    expect(html).toContain('py-[var(--table-cell-padding-block)]')
    expect(html).toContain('align-middle')
  })

  it('renders comparison variant with stacked labels and row headers', () => {
    const html = renderToStaticMarkup(
      <Table variant="comparison" responsiveMode="stack" stackAt="md">
        <TableHeader>
          <Row>
            <Column>Category</Column>
            <Column>This Claim</Column>
            <Column>Recommendation</Column>
          </Row>
        </TableHeader>
        <TableBody>
          <Row>
            <Column isColumnHeader={false} isRowHeader>
              Documentation
            </Column>
            <Cell stackLabel="This Claim">Not available</Cell>
            <Cell
              stackLabel="Recommendation"
              tone="positive"
              toneIntensity="extra-light"
            >
              Updated progress note
            </Cell>
          </Row>
        </TableBody>
      </Table>
    )

    expect(html).toContain('data-layout="fixed"')
    expect(html).toContain('block md:table')
    expect(html).toContain('sr-only md:not-sr-only md:table-header-group')
    expect(html).toContain('overflow-visible')
    expect(html).toContain('ailevate-table__stack-label')
    expect(html).toContain('scope="row"')
    expect(html).not.toContain('data-theme="light"')
    expect(html).toContain('bg-[var(--tokens-success-extra-light)]')
    expect(html).toContain('align-top')
    expect(html).toContain('Updated progress note')
  })

  it('supports explicit layout, overflow, and responsive column widths', () => {
    const html = renderToStaticMarkup(
      <Table layout="fixed" overflowBehavior="hidden">
        <TableHeader>
          <Row>
            <Column width={{ md: '10rem' }}>Category</Column>
            <Column>Name</Column>
          </Row>
        </TableHeader>
        <TableBody>
          <Row>
            <Cell>Documentation</Cell>
            <Cell>Updated progress note</Cell>
          </Row>
        </TableBody>
      </Table>
    )

    expect(html).toContain('table-fixed')
    expect(html).toContain('overflow-hidden')
    expect(html).toContain('ailevate-table__column-width')
    expect(html).toContain('--table-column-width-md:10rem')
  })

  it('writes responsive spacing variables to the table root style', () => {
    const html = renderToStaticMarkup(
      <Table rowSpacing={{ xs: 1, md: 3 }} columnSpacing={{ xs: 2, lg: 4 }}>
        <TableHeader>
          <Row>
            <Column>ID</Column>
          </Row>
        </TableHeader>
        <TableBody>
          <Row>
            <Cell>1</Cell>
          </Row>
        </TableBody>
      </Table>
    )

    expect(html).toContain(
      '--table-cell-padding-block-base:calc(1*var(--spacing-standard-8,0.5rem))'
    )
    expect(html).toContain(
      '--table-cell-padding-block-md:calc(3*var(--spacing-standard-8,0.5rem))'
    )
    expect(html).toContain(
      '--table-cell-padding-inline-lg:calc(4*var(--spacing-standard-8,0.5rem))'
    )
    expect(html).not.toContain('--table-cell-padding-inline-base')
  })

  it('can preserve the last row divider when explicitly requested', () => {
    const html = renderToStaticMarkup(
      <Table variant="comparison">
        <TableHeader>
          <Row>
            <Column>Category</Column>
            <Column>Recommendation</Column>
          </Row>
        </TableHeader>
        <TableBody showLastRowDivider>
          <Row>
            <Column isColumnHeader={false} isRowHeader>
              Documentation
            </Column>
            <Cell tone="positive" toneIntensity="extra-light">
              Updated progress note
            </Cell>
          </Row>
        </TableBody>
      </Table>
    )

    expect(html).toContain('border-b border-[var(--tokens-base-border)]')
    expect(html).not.toContain('[&_tr:last-child]:border-0')
  })

  it('supports inset comparison padding overrides', () => {
    const html = renderToStaticMarkup(
      <Table variant="comparison" comparisonPaddingMode="inset" spacing={1}>
        <TableHeader>
          <Row>
            <Column>Category</Column>
            <Column>This Claim</Column>
          </Row>
        </TableHeader>
        <TableBody>
          <Row>
            <Column isColumnHeader={false} isRowHeader>
              Documentation
            </Column>
            <Cell>Not available</Cell>
          </Row>
        </TableBody>
      </Table>
    )

    expect(html).toContain(
      'px-[var(--table-cell-padding-inline)] py-[var(--table-cell-padding-block)]'
    )
    expect(html).not.toContain('px-0 pb-3')
    expect(html).not.toContain('px-0 py-[var(--table-cell-padding-block)]')
    expect(html).toContain(
      '--table-cell-padding-block-base:calc(1*var(--spacing-standard-8,0.5rem))'
    )
    expect(html).toContain(
      '--table-cell-padding-inline-base:calc(1*var(--spacing-standard-8,0.5rem))'
    )
  })

  it('supports per-cell vertical alignment overrides', () => {
    const html = renderToStaticMarkup(
      <Table variant="comparison">
        <TableHeader>
          <Row>
            <Column verticalAlign="bottom">Category</Column>
            <Column>This Claim</Column>
          </Row>
        </TableHeader>
        <TableBody>
          <Row>
            <Column isColumnHeader={false} isRowHeader verticalAlign="middle">
              Documentation
            </Column>
            <Cell verticalAlign="bottom">Not available</Cell>
          </Row>
        </TableBody>
      </Table>
    )

    expect(html).toContain('align-bottom')
    expect(html).toContain('align-middle')
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TypographySelectors } from '@/service-design-system/selectors/components/Typography'
import { List } from './List'

describe('List', () => {
  it('renders an unordered list with typography selector instrumentation', () => {
    const html = renderToStaticMarkup(
      <List>
        <li>First item</li>
      </List>
    )

    expect(html).toContain('<ul')
    expect(html).toContain(`data-testid="${TypographySelectors.list.root}"`)
    expect(html).toContain('list-disc')
    expect(html).toContain('pl-5')
  })

  it('renders an ordered list when kind is ordered', () => {
    const html = renderToStaticMarkup(
      <List kind="ordered">
        <li>First item</li>
      </List>
    )

    expect(html).toContain('<ol')
    expect(html).toContain('list-decimal')
  })

  it('forwards ordered-list attributes when kind is ordered', () => {
    const html = renderToStaticMarkup(
      <List kind="ordered" start={3} reversed>
        <li>First item</li>
      </List>
    )

    expect(html).toContain('<ol')
    expect(html).toContain('start="3"')
    expect(html).toContain('reversed=""')
  })

  it('applies a testIdKey when provided', () => {
    const html = renderToStaticMarkup(
      <List testIdKey="claim-summary-list">
        <li>First item</li>
      </List>
    )

    expect(html).toContain('data-testid-key="claim-summary-list"')
  })

  it('derives testIdKey from aria-label before id when omitted', () => {
    const html = renderToStaticMarkup(
      <List kind="ordered" aria-label="Claim summary list" id="summary-list">
        <li>First item</li>
      </List>
    )

    expect(html).toContain('data-testid-key="Claim summary list"')
    expect(html).not.toContain('data-testid-key="summary-list"')
  })
})

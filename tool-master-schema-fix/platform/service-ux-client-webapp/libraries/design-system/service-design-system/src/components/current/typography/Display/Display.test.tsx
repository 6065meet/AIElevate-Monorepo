import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DisplaySelectors } from '@/service-design-system/selectors/components/Display'
import { Display } from './Display'

describe('Display', () => {
  it('renders with default semantic level and selector', () => {
    const html = renderToStaticMarkup(<Display>Display</Display>)

    expect(html).toContain('<h1')
    expect(html).toContain(`data-testid="${DisplaySelectors.root}"`)
    expect(html).toContain('[font-size:var(--font-size-3xl)]')
  })

  it('maps level to medium variant when level is 2 and variant is omitted', () => {
    const html = renderToStaticMarkup(
      <Display level={2}>Display Level 2</Display>
    )

    expect(html).toContain('<h2')
    expect(html).toContain('[font-size:var(--font-size-2xl)]')
  })

  it('keeps semantic level when variant is explicitly overridden', () => {
    const html = renderToStaticMarkup(
      <Display level={3} variant="large" id="hero-display">
        Display Override
      </Display>
    )

    expect(html).toContain('<h3')
    expect(html).toContain('[font-size:var(--font-size-3xl)]')
    expect(html).toContain('data-testid-key="hero-display"')
  })

  it('applies truncation class when truncate is enabled', () => {
    const html = renderToStaticMarkup(<Display truncate>Display</Display>)

    expect(html).toContain('truncate')
  })
})

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ActionCard } from './ActionCard'

describe('ActionCard', () => {
  it('keeps positive tone surfaces on the ambient theme', () => {
    const html = renderToStaticMarkup(
      <ActionCard tone="positive">Positive content</ActionCard>
    )

    expect(html).toContain('data-tone="positive"')
    expect(html).toContain('data-variant="success"')
    expect(html).not.toContain('data-theme="light"')
  })

  it('keeps neutral tone on the ambient theme', () => {
    const html = renderToStaticMarkup(<ActionCard>Neutral content</ActionCard>)

    expect(html).toContain('data-tone="neutral"')
    expect(html).not.toContain('data-theme="light"')
  })

  it('supports the medium fixed-height layout variant', () => {
    const html = renderToStaticMarkup(
      <ActionCard height="medium">Dense content</ActionCard>
    )

    expect(html).toContain('h-[3.5rem]')
    expect(html).toContain('overflow-hidden')
  })
})

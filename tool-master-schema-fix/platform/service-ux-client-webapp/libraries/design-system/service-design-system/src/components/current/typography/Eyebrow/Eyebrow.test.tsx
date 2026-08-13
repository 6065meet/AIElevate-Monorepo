import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EyebrowSelectors } from '@/service-design-system/selectors/components/Eyebrow'
import { Eyebrow } from './Eyebrow'

describe('Eyebrow', () => {
  it('renders with eyebrow-default styling and selector instrumentation', () => {
    const html = renderToStaticMarkup(<Eyebrow>Eyebrow</Eyebrow>)

    expect(html).toContain('<p')
    expect(html).toContain(`data-testid="${EyebrowSelectors.root}"`)
    expect(html).toContain('tracking-[0.08em]')
  })

  it('derives data-testid-key from props when testIdKey is not supplied', () => {
    const html = renderToStaticMarkup(
      <Eyebrow id="eyebrow-id">Eyebrow With Key</Eyebrow>
    )

    expect(html).toContain('data-testid-key="eyebrow-id"')
  })
})

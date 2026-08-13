import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TypographySelectors } from '@/service-design-system/selectors/components/Typography'
import { Text } from './Text'

describe('Text', () => {
  it('renders as a span by default with semantic normal variant', () => {
    const html = renderToStaticMarkup(<Text>Normal text</Text>)

    expect(html).toContain('<span')
    expect(html).toContain(`data-testid="${TypographySelectors.text.root}"`)
    expect(html).toContain('text-[var(--tokens-nav-head)]')
    expect(html).toContain('[font-size:var(--font-size-xxs)]')
    expect(html).toContain('[line-height:var(--font-line-height-xs)]')
  })

  it('supports semantic strong/error/success variants', () => {
    const strong = renderToStaticMarkup(<Text variant="strong">Strong</Text>)
    const error = renderToStaticMarkup(<Text variant="error">Error</Text>)
    const success = renderToStaticMarkup(<Text variant="success">Success</Text>)

    expect(strong).toContain('text-[var(--tokens-base-text)]')
    expect(strong).toContain('font-bold')

    expect(error).toContain('text-[var(--tokens-error-text)]')
    expect(error).toContain('font-bold')

    expect(success).toContain('text-[var(--tokens-success-text)]')
    expect(success).toContain('font-bold')
  })

  it('applies a tone colour while keeping the variant scale', () => {
    const html = renderToStaticMarkup(
      <Text variant="success" tone="neutral">
        $50.00
      </Text>
    )

    // neutral tone colour (the neutral token), not the success colour...
    expect(html).toContain('text-[var(--tokens-neutral-text)]')
    expect(html).not.toContain('text-[var(--tokens-success-text)]')
    // ...but the success variant's bold scale is preserved.
    expect(html).toContain('font-bold')
  })

  it('supports paragraph-compatible variants and polymorphism', () => {
    const html = renderToStaticMarkup(
      <Text component="p" variant="body">
        Body text
      </Text>
    )

    expect(html).toContain('<p')
    expect(html).toContain('[font-size:var(--font-size-sm)]')
    expect(html).toContain('[line-height:var(--font-line-height-sm)]')
  })
})

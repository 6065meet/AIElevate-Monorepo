import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MiscSelectors } from '@/service-design-system/selectors/components'
import { DisplayValue, EMPTY_VALUE_DISPLAY } from './DisplayValue'

describe('DisplayValue', () => {
  it('renders the default fallback for empty values', () => {
    const html = renderToStaticMarkup(<DisplayValue value={null} />)

    expect(html).toContain(
      `data-testid="${MiscSelectors.displayValue.fallbackContainer}"`
    )
    expect(html).toContain(EMPTY_VALUE_DISPLAY)
  })

  it('does not normalize malformed entity strings by default', () => {
    const html = renderToStaticMarkup(
      <DisplayValue value="undefined undefined" />
    )

    expect(html).toContain('undefined undefined')
  })

  it('treats known entity fallback artifacts as empty when normalization is enabled', () => {
    const malformedValues = [
      '--',
      ` ${EMPTY_VALUE_DISPLAY} `,
      'undefined undefined',
      'Undefined Undefined'
    ]

    for (const malformedValue of malformedValues) {
      const html = renderToStaticMarkup(
        <DisplayValue value={malformedValue} normalization="entity-fallback" />
      )

      expect(html).toContain(
        `data-testid="${MiscSelectors.displayValue.fallbackContainer}"`
      )
      expect(html).toContain(EMPTY_VALUE_DISPLAY)
    }
  })

  it('trims string values when entity fallback normalization is enabled', () => {
    const html = renderToStaticMarkup(
      <DisplayValue value="  ACME Health  " normalization="entity-fallback" />
    )

    expect(html).toContain('ACME Health')
    expect(html).not.toContain('  ACME Health  ')
  })

  it('passes the normalized value to render prop', () => {
    const html = renderToStaticMarkup(
      <DisplayValue
        value="  PAYER-123  "
        normalization="entity-fallback"
        render={resolvedValue => <span>[{resolvedValue}]</span>}
      />
    )

    expect(html).toContain('<span>[PAYER-123]</span>')
  })
})

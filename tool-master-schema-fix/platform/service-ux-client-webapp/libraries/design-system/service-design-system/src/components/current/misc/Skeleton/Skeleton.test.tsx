import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Skeleton } from './Skeleton'

describe('Skeleton', () => {
  it('renders the default surface-aware skeleton background', () => {
    const html = renderToStaticMarkup(<Skeleton />)

    expect(html).toContain('data-variant="default"')
    expect(html).toContain('bg-skeleton')
  })

  it('supports a contrast variant for stronger loading emphasis', () => {
    const html = renderToStaticMarkup(<Skeleton variant="contrast" />)

    expect(html).toContain('data-variant="contrast"')
    expect(html).toContain('bg-skeleton-contrast')
  })
})

// @vitest-environment jsdom

import { act, createRef, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { SurfaceSelectors } from '@/service-design-system/selectors/components/Surface'
import { Surface } from './Surface'

describe('Surface', () => {
  let container: HTMLDivElement
  let root: Root

  const renderComponent = (component: ReactNode) => {
    act(() => {
      root.render(component)
    })
  }

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })

    container.remove()
  })

  it('defaults to the page surface context', () => {
    const html = renderToStaticMarkup(<Surface>Page content</Surface>)

    expect(html).toContain('data-testid="surface--container"')
    expect(html).toContain('data-surface="page"')
    expect(html).toContain('bg-[var(--tokens-base-bg-page)]')
    expect(html).toContain('[--skeleton:var(--surface-page-skeleton)]')
    expect(html).toContain(
      '[--skeleton-contrast:var(--surface-page-skeleton-contrast)]'
    )
  })

  it('supports the card surface context', () => {
    const html = renderToStaticMarkup(
      <Surface variant="card">Card content</Surface>
    )

    expect(html).toContain('data-surface="card"')
    expect(html).toContain('bg-[var(--surface-card)]')
    expect(html).toContain('[--skeleton:var(--surface-card-skeleton)]')
    expect(html).toContain(
      '[--skeleton-contrast:var(--surface-card-skeleton-contrast)]'
    )
  })

  it('supports refs on the root element via React 19 ref props', () => {
    const ref = createRef<HTMLDivElement>()

    renderComponent(<Surface ref={ref}>Surface content</Surface>)

    expect(ref.current).not.toBeNull()
    expect(ref.current?.getAttribute('data-testid')).toBe(
      SurfaceSelectors.container
    )
  })
})

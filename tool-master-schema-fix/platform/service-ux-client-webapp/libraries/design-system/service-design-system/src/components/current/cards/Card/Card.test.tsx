// @vitest-environment jsdom

import { act, createRef, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CardSelectors } from '@/service-design-system/selectors/components'
import { Card, CardContent, CardHeader, CardTitle } from './Card'

describe('Card', () => {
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

  it('keeps success surfaces on the ambient theme', () => {
    const html = renderToStaticMarkup(
      <Card variant="success">
        <CardContent>Success content</CardContent>
      </Card>
    )

    expect(html).toContain('data-variant="success"')
    expect(html).toContain('data-surface="success"')
    expect(html).not.toContain('data-theme="light"')
    expect(html).toContain('text-[#252525]')
    expect(html).toContain('dark:text-white')
    expect(html).toContain('[--skeleton:var(--surface-success-skeleton)]')
  })

  it('keeps neutral cards on the ambient theme', () => {
    const html = renderToStaticMarkup(
      <Card>
        <CardContent>Neutral content</CardContent>
      </Card>
    )

    expect(html).toContain('data-variant="neutral"')
    expect(html).toContain('data-surface="card"')
    expect(html).not.toContain('data-theme="light"')
    expect(html).toContain('[--skeleton:var(--surface-card-skeleton)]')
  })

  it('renders without a border or shadow by default', () => {
    const html = renderToStaticMarkup(
      <Card>
        <CardContent>Borderless content</CardContent>
      </Card>
    )

    expect(html).toContain('border-0')
    expect(html).toContain('shadow-none')
  })

  it('renders a border and shadow when bordered', () => {
    const html = renderToStaticMarkup(
      <Card bordered>
        <CardContent>Bordered content</CardContent>
      </Card>
    )

    expect(html).not.toContain('border-0')
    expect(html).not.toContain('shadow-none')
  })

  it('defaults the built-in heading variant to cardTitle', () => {
    const htmlWithDefault = renderToStaticMarkup(
      <Card heading="Built-in Title">
        <CardContent>Content</CardContent>
      </Card>
    )
    const htmlWithExplicitCardTitle = renderToStaticMarkup(
      <Card heading="Built-in Title" headingVariant="cardTitle">
        <CardContent>Content</CardContent>
      </Card>
    )

    expect(htmlWithDefault).toBe(htmlWithExplicitCardTitle)
  })

  it('supports overriding the built-in header bottom spacing via Card', () => {
    const html = renderToStaticMarkup(
      <Card heading="Built-in Title" headerBottomSpacing={1}>
        <CardContent>Content</CardContent>
      </Card>
    )

    expect(html).toContain('Built-in Title')
    expect(html).toContain(
      'padding-bottom:calc(1*var(--spacing-standard-8,0.5rem))'
    )
  })

  it('supports overriding the header bottom spacing in composition', () => {
    const html = renderToStaticMarkup(
      <Card>
        <CardHeader bottomSpacing={1}>
          <CardTitle>Composed Title</CardTitle>
        </CardHeader>
        <CardContent>Content</CardContent>
      </Card>
    )

    expect(html).toContain('Composed Title')
    expect(html).toContain(
      'padding-bottom:calc(1*var(--spacing-standard-8,0.5rem))'
    )
  })

  it('supports column card layouts with growable scrollable content', () => {
    const html = renderToStaticMarkup(
      <Card layout="column" fullHeight>
        <CardContent grow overflowY="auto">
          Scrollable content
        </CardContent>
      </Card>
    )

    expect(html).toContain('flex min-h-0 flex-col')
    expect(html).toContain('h-full')
    expect(html).toContain('flex-1 flex min-h-0 flex-col')
    expect(html).toContain('ailevate-card-content-body')
    expect(html).toContain('min-h-0')
    expect(html).toContain('flex-1')
    expect(html).toContain('overflow-y-auto')
  })

  it('forwards refs to the card root element', () => {
    const ref = createRef<HTMLDivElement>()

    renderComponent(
      <Card ref={ref}>
        <CardContent>Content</CardContent>
      </Card>
    )

    expect(ref.current).not.toBeNull()
    expect(ref.current?.getAttribute('data-testid')).toBe(
      CardSelectors.container
    )
  })
})

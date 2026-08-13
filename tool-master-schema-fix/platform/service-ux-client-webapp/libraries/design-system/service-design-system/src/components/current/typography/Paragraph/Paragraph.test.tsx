import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { TypographySelectors } from '@/service-design-system/selectors/components/Typography'
import { Paragraph } from './Paragraph'

describe('Paragraph', () => {
  it('renders default caption variant with typography selector instrumentation', () => {
    const html = renderToStaticMarkup(<Paragraph>Paragraph</Paragraph>)

    expect(html).toContain('<p')
    expect(html).toContain(
      `data-testid="${TypographySelectors.paragraph.root}"`
    )
    expect(html).toContain('[font-size:var(--font-size-xxs)]')
    expect(html).toContain('[color:var(--tokens-nav-text-sub)]')
    expect(html).toContain('font-normal')
    expect(html).toContain('not-italic')
    expect(html).toContain('text-left')
  })

  it('renders as a span when component is set', () => {
    const html = renderToStaticMarkup(
      <Paragraph component="span">Inline paragraph text</Paragraph>
    )

    expect(html).toContain('<span')
    expect(html).toContain('[font-size:var(--font-size-xxs)]')
    expect(html).toContain('[font-family:var(--font-family-body)]')
    expect(html).toContain(
      `data-testid="${TypographySelectors.paragraph.root}"`
    )
  })

  it('applies first-class tone/layout/overflow props', () => {
    const html = renderToStaticMarkup(
      <Paragraph
        tone="muted"
        weight="medium"
        emphasis="italic"
        align="center"
        lineHeight="compact"
        grow
        truncate
        noWrap
      >
        Styled paragraph
      </Paragraph>
    )

    expect(html).toContain('[color:var(--tokens-base-text-50)]')
    expect(html).toContain('font-medium')
    expect(html).toContain('italic')
    expect(html).toContain('text-center')
    expect(html).toContain('leading-[150%]')
    expect(html).toContain('flex-1')
    expect(html).toContain('truncate')
    expect(html).toContain('whitespace-nowrap')
  })

  it('supports multiline clamping', () => {
    const html = renderToStaticMarkup(
      <Paragraph clampLines={2}>Clamped paragraph</Paragraph>
    )

    expect(html).toContain('overflow-hidden')
    expect(html).toContain('text-ellipsis')
    expect(html).toContain('[-webkit-line-clamp:2]')
  })

  it('gives clampLines precedence over truncate and noWrap', () => {
    const html = renderToStaticMarkup(
      <Paragraph clampLines={2} truncate noWrap>
        Clamped paragraph
      </Paragraph>
    )

    expect(html).toContain('overflow-hidden')
    expect(html).toContain('[-webkit-line-clamp:2]')
    expect(html).not.toContain('truncate')
    expect(html).not.toContain('whitespace-nowrap')
  })
})

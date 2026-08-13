import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { setComponentTranslations } from '@/service-design-system/lib/translations/global'
import { DefinitionItem } from './DefinitionItem'
import { DescriptionList } from './DescriptionList'

describe('DescriptionList', () => {
  it('keeps legacy grid layout as default variant', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { columns: 2 },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('grid')
    expect(html).toContain('md:grid-cols-2')
    expect(html).not.toContain('description-list--labels-container')
  })

  it('shrinks the term column to its content in the vertical variant', () => {
    const defaultVerticalHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'vertical', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    const stackVerticalHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'vertical',
          verticalOverflowBehavior: 'stack',
          showLabels: false
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(defaultVerticalHtml).toContain(
      'grid-cols-[fit-content(50%)_minmax(0,1fr)]'
    )
    expect(stackVerticalHtml).toContain(
      'md:grid-cols-[fit-content(50%)_minmax(0,1fr)]'
    )
  })

  it('renders labels for vertical variant by default', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'vertical' },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('description-list--labels-term')
    expect(html).toContain('description-list--labels-details')
    expect(html).toContain('Term')
    expect(html).toContain('Details')
  })

  it('hides labels when showLabels is false', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'horizontal', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).not.toContain('description-list--labels-container')
  })

  it('marks visual labels as presentation-only', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'vertical' },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('role="presentation"')
  })

  it('renders visual labels using dt/dd elements', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'horizontal' },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('<dt data-testid="description-list--labels-term"')
    expect(html).toContain('<dd data-testid="description-list--labels-details"')
  })

  it('respects prop label overrides over translations', () => {
    setComponentTranslations(
      'descriptionList',
      {
        termLabel: 'Translated Term',
        detailsLabel: 'Translated Details'
      },
      false
    )

    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'vertical',
          termLabel: 'Field',
          detailsLabel: 'Value'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('Field')
    expect(html).toContain('Value')
    expect(html).not.toContain('Translated Term')
    expect(html).not.toContain('Translated Details')

    setComponentTranslations('descriptionList', {}, false)
  })

  it('supports horizontal overflow behavior classes', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'horizontal',
          horizontalOverflowBehavior: 'wrap'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('flex-wrap')
    expect(html).toContain('max-w-full')
  })

  it('does not force a fixed height for horizontal layout', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'horizontal',
          horizontalOverflowBehavior: 'scroll'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('h-auto')
    expect(html).not.toContain('h-[7.5625rem]')
  })

  it('applies space-between classes for horizontal scroll and wrap layouts', () => {
    const scrollHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'horizontal',
          horizontalOverflowBehavior: 'scroll',
          horizontalLayout: 'space-between'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    const wrapHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'horizontal',
          horizontalOverflowBehavior: 'wrap',
          horizontalLayout: 'space-between'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(scrollHtml).toContain('w-full justify-between')
    expect(wrapHtml).toContain('w-full justify-between')
  })

  it('applies responsive space-between classes for stack and vertical-then-stack layouts', () => {
    const stackHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'horizontal',
          horizontalOverflowBehavior: 'stack',
          horizontalLayout: 'space-between'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    const verticalThenStackHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'horizontal',
          horizontalOverflowBehavior: 'vertical-then-stack',
          horizontalLayout: 'space-between'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(stackHtml).toContain('md:w-full md:justify-between')
    expect(verticalThenStackHtml).toContain('xl:w-full xl:justify-between')
  })

  it('enables overflow-responsive mode metadata for horizontal variants', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        {
          variant: 'horizontal',
          horizontalOverflowBehavior: 'stack',
          horizontalResponsiveMode: 'on-overflow',
          horizontalLayout: 'space-between'
        },
        createElement(DefinitionItem, {
          term: 'Claim ID',
          details: '123456789'
        })
      )
    )

    expect(html).toContain('data-horizontal-responsive-fallback-active="false"')
    expect(html).toContain('overflow-x-auto')
    expect(html).toContain('w-full justify-between')
  })

  it('applies details alignment classes in horizontal and default variants', () => {
    const horizontalHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'horizontal', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Denied Amount',
          details: '$120.00',
          detailsAlign: 'end'
        })
      )
    )

    const defaultHtml = renderToStaticMarkup(
      createElement(
        DescriptionList,
        null,
        createElement(DefinitionItem, {
          term: 'Denied Amount',
          details: '$120.00',
          detailsAlign: 'center'
        })
      )
    )

    expect(horizontalHtml).toContain('flex w-full items-center')
    expect(horizontalHtml).toContain('justify-end text-right')
    expect(defaultHtml).toContain('flex w-full items-center')
    expect(defaultHtml).toContain('justify-center text-center')
  })

  it('preserves fallback typography when semantic variants are not provided', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'horizontal', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Denied Amount',
          details: '$120.00'
        })
      )
    )

    // Font-size now comes from the resolved size class (the list defaults:
    // term `xxs`, details `xs`), not a hard-coded `text-[0.75rem]`/`text-[0.875rem]`.
    expect(html).toContain('[font-size:var(--font-size-xxs)]')
    expect(html).toContain('[font-size:var(--font-size-xs)]')
    expect(html).toContain('text-[var(--tokens-nav-head)]')
    expect(html).toContain('text-[var(--tokens-base-text)]')
    expect(html).not.toContain('text-[0.75rem]')
    expect(html).not.toContain('text-[0.875rem]')
  })

  it('supports semantic term/details variants on definition items', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'horizontal', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Denied Amount',
          details: '$120.00',
          termVariant: 'normal',
          detailsVariant: 'error'
        })
      )
    )

    expect(html).toContain('text-[var(--tokens-nav-head)]')
    expect(html).toContain('text-[var(--tokens-error-text)]')
    expect(html).toContain('font-bold')
  })

  it('keeps font-size fixed across variants (size is decoupled from variant)', () => {
    // The `error` variant would otherwise bump font-size to `--font-size-xs`;
    // the list default (`xxs` term / `xs` details) must win so a variant only
    // changes colour/weight.
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'horizontal', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Appeal Deadline',
          details: '6/15/2026',
          termVariant: 'error',
          detailsVariant: 'error'
        })
      )
    )

    // Variant still drives colour…
    expect(html).toContain('text-[var(--tokens-error-text)]')
    // …but size tracks the list defaults, not the variant.
    expect(html).toContain('[font-size:var(--font-size-xxs)]')
    expect(html).toContain('[font-size:var(--font-size-xs)]')
  })

  it('applies the list `size` to every term and details value', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'vertical', showLabels: false, size: 'xxs' },
        createElement(DefinitionItem, {
          term: 'Appeal Deadline',
          details: '6/15/2026',
          termVariant: 'error',
          detailsVariant: 'error'
        })
      )
    )

    // Both columns collapse to xxs, none left at the `xs` details default.
    expect(html).toContain('[font-size:var(--font-size-xxs)]')
    expect(html).not.toContain('[font-size:var(--font-size-xs)]')
  })

  it('supports semantic surface tones on definition details', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'vertical', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Recommendation',
          details: 'Progress note',
          detailsSurfaceTone: 'positive',
          detailsSurfaceToneIntensity: 'extra-light'
        })
      )
    )

    expect(html).not.toContain('data-theme="light"')
    expect(html).toContain('bg-[var(--tokens-success-extra-light)]')
    expect(html).toContain('border-[var(--tokens-base-border)]')
  })

  it('supports adding a separator before a specific item', () => {
    const html = renderToStaticMarkup(
      createElement(
        DescriptionList,
        { variant: 'horizontal', showLabels: false },
        createElement(DefinitionItem, {
          term: 'Paid Amount',
          details: '$80.00'
        }),
        createElement(DefinitionItem, {
          term: 'Potential Revenue',
          details: '$40.00',
          isSeparated: true
        })
      )
    )

    expect(html).toContain('border-l')
    expect(html).toContain('pl-6')
  })
})

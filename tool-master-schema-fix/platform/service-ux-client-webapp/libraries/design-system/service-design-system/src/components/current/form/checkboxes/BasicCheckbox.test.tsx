import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CheckboxSelectors } from '@/service-design-system/selectors/components/Checkbox'
import { BasicCheckbox } from './BasicCheckbox'

describe('BasicCheckbox', () => {
  it('renders content with default selector instrumentation', () => {
    const html = renderToStaticMarkup(
      createElement(BasicCheckbox, null, 'Basic checkbox')
    )

    expect(html).toContain('Basic checkbox')
    expect(html).toContain(CheckboxSelectors.container)
  })
})

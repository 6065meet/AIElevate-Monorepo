import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TestSelectors } from '@/library-common-resources/testing'
import { StandardIcon } from './StandardIcon'

describe('StandardIcon', () => {
  it('forwards the optional color prop to the rendered icon stroke', () => {
    render(<StandardIcon type="externalLink" color="var(--text-muted)" />)

    expect(
      screen.getByTestId(TestSelectors.webapp.StandardIconSelectors.container)
    ).toHaveAttribute('stroke', 'var(--text-muted)')
  })
})

import { describe, expect, it } from 'vitest'
import { buttonVariants } from './button'

describe('buttonVariants', () => {
  it('removes underline when inline-link is disabled', () => {
    const classes = buttonVariants({ variant: 'inline-link' })

    expect(classes).toContain('underline')
    expect(classes).toContain('data-[disabled]:no-underline')
  })
})
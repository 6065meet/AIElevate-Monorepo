import { describe, expect, it } from 'vitest'
import { assertSupportedCustomerConfiguration } from '../src/libs/customerConfiguration'

describe('customer configuration', () => {
  it('allows default ailevate configurations', () => {
    expect(() =>
      assertSupportedCustomerConfiguration({
        env: 'dev',
        customer: 'ailevate',
        preset: 'default'
      })
    ).not.toThrow()
  })

  it('allows non-ailevate customers only for cx/prod', () => {
    expect(() =>
      assertSupportedCustomerConfiguration({
        env: 'prod',
        customer: 'wacocardi',
        preset: 'cx'
      })
    ).not.toThrow()
  })

  it('rejects unsupported non-ailevate configurations', () => {
    expect(() =>
      assertSupportedCustomerConfiguration({
        env: 'staging',
        customer: 'wacocardi',
        preset: 'cx'
      })
    ).toThrow(
      'Non-ailevate customers are currently only supported with --preset cx --env prod.'
    )
  })
})

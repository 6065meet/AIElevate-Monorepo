import { afterEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { createLaunchDarklyContext } from '../createLaunchDarklyContext'

describe('createLaunchDarklyContext', () => {
  const testContext = createTestContext()

  afterEach(() => {
    testContext.restoreAll()
  })

  it('should create context with valid customer name and environment', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_NAME: 'TestCustomer',
        AILEVATE_CUSTOMER_ENVIRONMENT: 'production'
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toEqual({
      kind: 'customer',
      key: 'TestCustomer-production',
      name: 'TestCustomer (production)',
      environment: 'production',
      customer: 'TestCustomer'
    })
  })

  it('should create context with single valid value and fallback for other', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_NAME: 'TestCustomer',
        AILEVATE_CUSTOMER_ENVIRONMENT: 'unknown'
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toEqual({
      kind: 'customer',
      key: 'TestCustomer-unknown',
      name: 'TestCustomer (unknown)',
      environment: 'unknown',
      customer: 'TestCustomer'
    })
  })

  it('should create context when only environment is provided', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_NAME: 'unknown',
        AILEVATE_CUSTOMER_ENVIRONMENT: 'staging'
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toEqual({
      kind: 'customer',
      key: 'unknown-staging',
      name: 'unknown (staging)',
      environment: 'staging',
      customer: 'unknown'
    })
  })

  it('should return undefined when both values are default "unknown"', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_NAME: 'unknown',
        AILEVATE_CUSTOMER_ENVIRONMENT: 'unknown'
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toBeUndefined()
  })

  it('should return undefined when both values are empty strings', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_NAME: '',
        AILEVATE_CUSTOMER_ENVIRONMENT: ''
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toEqual({
      kind: 'customer',
      key: 'unknown-unknown',
      name: 'unknown (unknown)',
      environment: 'unknown',
      customer: 'unknown'
    })
  })

  it('should handle special characters in customer name and environment', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_NAME: 'Test-Customer_123',
        AILEVATE_CUSTOMER_ENVIRONMENT: 'dev.environment'
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toEqual({
      kind: 'customer',
      key: 'Test-Customer_123-dev.environment',
      name: 'Test-Customer_123 (dev.environment)',
      environment: 'dev.environment',
      customer: 'Test-Customer_123'
    })
  })

  it('should use fallback when customer name is missing but environment is provided', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_ENVIRONMENT: 'production'
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toEqual({
      kind: 'customer',
      key: 'unknown-production',
      name: 'unknown (production)',
      environment: 'production',
      customer: 'unknown'
    })
  })

  it('should use fallback when environment is missing but customer name is provided', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {
        AILEVATE_CUSTOMER_NAME: 'TestCustomer'
      }
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toEqual({
      kind: 'customer',
      key: 'TestCustomer-unknown',
      name: 'TestCustomer (unknown)',
      environment: 'unknown',
      customer: 'TestCustomer'
    })
  })

  it('should handle base configuration defaults', () => {
    const environment = testContext.createEnvironment({
      partialConfig: {}
    })

    const context = createLaunchDarklyContext(environment.config)

    expect(context).toBeUndefined()
  })
})

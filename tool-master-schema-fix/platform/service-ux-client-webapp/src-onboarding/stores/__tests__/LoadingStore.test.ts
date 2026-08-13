import { beforeEach, describe, expect, it } from 'vitest'
import { FlagsStore, mergeFlags } from '@/src-onboarding/stores/FlagsStore'
import { RootStore } from '@/src-onboarding/stores/RootStore'
import { createTestContext } from '@/src-onboarding/test/createTestContext'

describe('FlagsStore', () => {
  const testContext = createTestContext()

  /**
   * Restores mocks and test context between test cases.
   */
  beforeEach(() => {
    testContext.restoreAll()
  })

  /**
   * Verifies the public loading flags and reset helpers.
   */
  it('tracks idle, loading, and error flags', () => {
    const rootStore = new RootStore(testContext.createEnvironment())
    const flagsStore = new FlagsStore(rootStore)

    expect(flagsStore.isPending).toBe(true)
    expect(flagsStore.isIdle).toBe(false)
    expect(flagsStore.isLoading).toBe(false)
    expect(flagsStore.isError).toBe(false)
    expect(flagsStore.errorMessage).toBe(null)

    flagsStore.startLoading()

    expect(flagsStore.isIdle).toBe(false)
    expect(flagsStore.isLoading).toBe(true)
    expect(flagsStore.isError).toBe(false)

    flagsStore.fail('Request failed')

    expect(flagsStore.isIdle).toBe(false)
    expect(flagsStore.isLoading).toBe(false)
    expect(flagsStore.isError).toBe(true)
    expect(flagsStore.errorMessage).toBe('Request failed')

    flagsStore.reset()

    expect(flagsStore.isIdle).toBe(true)
    expect(flagsStore.isLoading).toBe(false)
    expect(flagsStore.isError).toBe(false)
    expect(flagsStore.errorMessage).toBe(null)
  })

  /**
   * Verifies merged flags expose OR-composed booleans and first error message.
   */
  it('merges multiple flag stores with OR semantics', () => {
    const rootStore = new RootStore(testContext.createEnvironment())
    const firstFlagsStore = new FlagsStore(rootStore)
    const secondFlagsStore = new FlagsStore(rootStore)
    const mergedFlagsStore = mergeFlags(firstFlagsStore, secondFlagsStore)

    expect(mergedFlagsStore.idle).toBe(true)
    expect(mergedFlagsStore.isLoading).toBe(false)
    expect(mergedFlagsStore.isError).toBe(false)
    expect(mergedFlagsStore.isSuccess).toBe(false)
    expect(mergedFlagsStore.state).toBe('pending')
    expect(mergedFlagsStore.errorMessage).toBe(null)

    firstFlagsStore.startLoading()

    expect(mergedFlagsStore.isLoading).toBe(true)
    expect(mergedFlagsStore.state).toBe('loading')

    secondFlagsStore.fail('Request failed')

    expect(mergedFlagsStore.isError).toBe(true)
    expect(mergedFlagsStore.state).toBe('loading')
    expect(mergedFlagsStore.errorMessage).toBe('Request failed')

    firstFlagsStore.success()

    expect(mergedFlagsStore.state).toBe('error')

    secondFlagsStore.success()

    expect(mergedFlagsStore.isSuccess).toBe(true)
    expect(mergedFlagsStore.state).toBe('success')
    expect(mergedFlagsStore.errorMessage).toBe(null)
  })
})

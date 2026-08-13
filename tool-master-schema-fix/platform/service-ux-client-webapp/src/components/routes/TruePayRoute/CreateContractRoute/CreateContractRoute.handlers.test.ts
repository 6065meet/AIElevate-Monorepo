import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import {
  handleCancelCreateContract,
  shouldEnableCreateContractUnsavedChangesPrompt,
  shouldSuppressCreateContractUnsavedChangesPrompt
} from './CreateContractRoute.handlers'

const testContext = createTestContext()

beforeEach(() => {
  testContext.restoreAll()
})

describe('shouldEnableCreateContractUnsavedChangesPrompt', () => {
  it('enables unsaved changes protection for brand-new contracts', () => {
    expect(shouldEnableCreateContractUnsavedChangesPrompt()).toBe(true)
  })

  it('keeps protection delegated to the initial status check for edit routes', () => {
    expect(
      shouldEnableCreateContractUnsavedChangesPrompt('existing-contract-id')
    ).toBe(false)
  })
})

describe('shouldSuppressCreateContractUnsavedChangesPrompt', () => {
  it('suppresses the unsaved changes dialog while upload is actively in progress', () => {
    expect(
      shouldSuppressCreateContractUnsavedChangesPrompt(true, false, false)
    ).toBe(true)
  })

  it('does not suppress the dialog after upload completes', () => {
    expect(
      shouldSuppressCreateContractUnsavedChangesPrompt(true, true, false)
    ).toBe(false)
  })

  it('does not suppress the dialog when upload has failed', () => {
    expect(
      shouldSuppressCreateContractUnsavedChangesPrompt(true, false, true)
    ).toBe(false)
  })
})

describe('handleCancelCreateContract', () => {
  it('resets clean state before navigating back to the contracts list', () => {
    const environment = testContext.createEnvironment()
    const { contractsCreateStore } = testContext.createStores()

    const navigateSpy = environment.spies.router.spyFor('navigate')
    const resetSpy = vi.spyOn(contractsCreateStore, 'reset')

    handleCancelCreateContract(contractsCreateStore)()

    expect(resetSpy).toHaveBeenCalledOnce()
    expect(navigateSpy).toHaveBeenCalledWith({
      to: '/true-pay/contracts'
    })
  })

  it('preserves dirty state so the unsaved changes blocker can intercept navigation', () => {
    const environment = testContext.createEnvironment()
    const { contractsCreateStore } = testContext.createStores()

    const navigateSpy = environment.spies.router.spyFor('navigate')
    const resetSpy = vi.spyOn(contractsCreateStore, 'reset')

    contractsCreateStore.setContractName('Draft contract')

    handleCancelCreateContract(contractsCreateStore)()

    expect(contractsCreateStore.hasUnsavedChanges).toBe(true)
    expect(resetSpy).not.toHaveBeenCalled()
    expect(navigateSpy).toHaveBeenCalledWith({
      to: '/true-pay/contracts'
    })
  })
})

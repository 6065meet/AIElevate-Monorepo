import { action } from 'mobx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractEntity } from '@/src/entities/ContractEntity'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { createTestContext } from '@/src/test/createTestContext'
import { handleSave } from './ContractEditDrawer.handlers'

/**
 * Flush pending microtasks/timers so the fire-and-forget promise chains inside
 * handleSave (saveContract().then(...) and showConfirm().then(...)) settle
 * before assertions run.
 */
function flush(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0))
}

describe('handleSave', () => {
  const testContext = createTestContext()
  let contractsStore: ContractsStore

  beforeEach(() => {
    testContext.restoreAll()
    testContext.createEnvironment()
    contractsStore = testContext.createStores().contractsStore
  })

  function makeContract(
    overrides: Partial<ContractDomain.Contract> = {}
  ): ContractDomain.Contract {
    return {
      id: 'contract-1',
      contract_name: 'Original Name',
      organization_ids: ['org-1'],
      effective_date_start: '2024-01-01',
      effective_date_end: '2024-12-31',
      payer_id: 'payer-1',
      status: 'active',
      ...overrides
    }
  }

  /**
   * Opens the edit drawer on a contract with the given status, then selects
   * nextStatus in the form. Returns the editDrawer plus spies for the two
   * confirmation surfaces and the save call.
   */
  function setup(
    currentStatus: ContractDomain.ContractStatusEnum | undefined,
    nextStatus: 'active' | 'inactive'
  ) {
    const { editDrawer } = contractsStore
    action(() =>
      editDrawer.openEditContractDrawer(
        new ContractEntity(makeContract({ status: currentStatus }))
      )
    )()
    action(() => editDrawer.setStatus(nextStatus))()

    const saveSpy = vi
      .spyOn(editDrawer, 'saveContract')
      .mockResolvedValue(undefined)
    // Suppress the real close (navigation side effects) after a successful save.
    vi.spyOn(editDrawer, 'close').mockImplementation(() => {})

    const deactivateOpenSpy = vi
      .spyOn(contractsStore.stores.deleteConfirmationStore, 'open')
      .mockImplementation(() => {})

    const showConfirmSpy = vi.fn().mockResolvedValue(true)
    // vi.spyOn(..., 'get') rejects getters whose value is a function (Vitest's
    // Properties<T> excludes function-typed keys); shadow the prototype getter
    // with an instance-level one instead. Fresh `contractsStore` per beforeEach
    // means no explicit teardown is needed.
    Object.defineProperty(contractsStore.ui, 'showConfirm', {
      configurable: true,
      get: () => showConfirmSpy
    })

    return { editDrawer, saveSpy, deactivateOpenSpy, showConfirmSpy }
  }

  it('opens the type-to-confirm deactivate flow and only saves on confirm when deactivating', async () => {
    const { saveSpy, deactivateOpenSpy, showConfirmSpy } = setup(
      'active',
      'inactive'
    )

    handleSave(contractsStore, 'edit-contract-form')()

    // Deactivation routes through the deleteConfirmationStore (type-to-confirm),
    // not the simple showConfirm dialog, and defers the save until confirmation.
    expect(deactivateOpenSpy).toHaveBeenCalledTimes(1)
    expect(showConfirmSpy).not.toHaveBeenCalled()
    expect(saveSpy).not.toHaveBeenCalled()

    // Simulate the user completing the type-to-confirm dialog.
    const config = deactivateOpenSpy.mock.calls[0][0]
    await config.onConfirm()

    expect(saveSpy).toHaveBeenCalledTimes(1)
  })

  it('does not save when the deactivate dialog is cancelled', async () => {
    const { saveSpy, deactivateOpenSpy } = setup('active', 'inactive')

    handleSave(contractsStore, 'edit-contract-form')()
    await flush()

    // Dialog opened, but the user never confirms (onConfirm is not invoked).
    expect(deactivateOpenSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy).not.toHaveBeenCalled()
  })

  it('opens the simple confirm dialog and only saves on confirm when activating', async () => {
    const { saveSpy, deactivateOpenSpy, showConfirmSpy } = setup(
      'inactive',
      'active'
    )
    showConfirmSpy.mockResolvedValue(true)

    handleSave(contractsStore, 'edit-contract-form')()

    // Activation uses the simple showConfirm dialog, not the type-to-confirm flow.
    expect(showConfirmSpy).toHaveBeenCalledTimes(1)
    expect(deactivateOpenSpy).not.toHaveBeenCalled()

    await flush()

    expect(saveSpy).toHaveBeenCalledTimes(1)
  })

  it('does not save when the activate dialog is cancelled', async () => {
    const { saveSpy, showConfirmSpy } = setup('inactive', 'active')
    showConfirmSpy.mockResolvedValue(false)

    handleSave(contractsStore, 'edit-contract-form')()
    await flush()

    expect(showConfirmSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy).not.toHaveBeenCalled()
  })

  it('saves without any confirm dialog when the status is unchanged', async () => {
    // Re-selecting the current status is not a status change, so neither
    // confirmation surface should open.
    const { saveSpy, deactivateOpenSpy, showConfirmSpy } = setup(
      'active',
      'active'
    )

    handleSave(contractsStore, 'edit-contract-form')()
    await flush()

    expect(deactivateOpenSpy).not.toHaveBeenCalled()
    expect(showConfirmSpy).not.toHaveBeenCalled()
    expect(saveSpy).toHaveBeenCalledTimes(1)
  })
})

import { action } from 'mobx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractEntity } from '@/src/entities/ContractEntity'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import { createTestContext } from '@/src/test/createTestContext'

describe('ContractEditDrawerStore', () => {
  const testContext = createTestContext()
  let contractsStore: ContractsStore
  let environment: ReturnType<typeof testContext.createEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
    environment = testContext.createEnvironment()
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

  describe('openEditContractDrawer', () => {
    it('populates the form from the given contract and opens the drawer', () => {
      const { editDrawer } = contractsStore
      const contract = new ContractEntity(makeContract())

      action(() => editDrawer.openEditContractDrawer(contract))()

      expect(editDrawer.contractName).toBe('Original Name')
      expect(editDrawer.payer).toBe('payer-1')
      expect(editDrawer.organizationIds).toEqual(['org-1'])
      expect(editDrawer.drawerStore.isOpen).toBe(true)
    })
  })

  describe('hasUnsavedChanges', () => {
    it('is false right after opening', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()

      expect(editDrawer.hasUnsavedChanges).toBe(false)
    })

    it('is true after a field changes', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()

      action(() => editDrawer.setContractName('Updated Name'))()

      expect(editDrawer.hasUnsavedChanges).toBe(true)
    })

    it('is not affected by re-selecting the same organizations in a different order', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(
            makeContract({ organization_ids: ['org-1', 'org-2'] })
          )
        )
      )()

      action(() => editDrawer.setOrganizationIds(['org-2', 'org-1']))()

      expect(editDrawer.hasUnsavedChanges).toBe(false)
    })

    it('is false again after closing', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()
      action(() => editDrawer.setContractName('Updated Name'))()

      action(() => editDrawer.close())()

      expect(editDrawer.hasUnsavedChanges).toBe(false)
    })
  })

  describe('validateForm', () => {
    it('fails and sets field errors when required fields are blank', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ payer_id: undefined }))
        )
      )()
      action(() => editDrawer.setContractName(''))()

      const isValid = action(() => editDrawer.validateForm())()

      expect(isValid).toBe(false)
      expect(editDrawer.hasFieldError('contractName')).toBe(true)
      expect(editDrawer.hasFieldError('payer')).toBe(true)
    })

    it('succeeds when all fields are valid', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()

      const isValid = action(() => editDrawer.validateForm())()

      expect(isValid).toBe(true)
    })
  })

  describe('saveContract', () => {
    it('rejects when the drawer was never opened', async () => {
      const { editDrawer } = contractsStore
      await expect(editDrawer.saveContract()).rejects.toThrow()
    })

    it('sends the full set of owned fields, not a partial diff', async () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()
      action(() => editDrawer.setContractName('Updated Name'))()

      const updateSpy =
        environment.spies.contractsRestService.spyFor('updateContract')
      updateSpy.mockResolvedValue(
        makeContract({ contract_name: 'Updated Name' })
      )
      vi.spyOn(contractsStore, 'refreshContracts').mockResolvedValue(undefined)

      await editDrawer.saveContract()

      expect(updateSpy).toHaveBeenCalledWith('contract-1', {
        contract_name: 'Updated Name',
        payer_id: 'payer-1',
        organization_ids: ['org-1'],
        effective_date_start: expect.any(String),
        effective_date_end: expect.any(String),
        status: 'active'
      })
    })

    it('updates the details store directly from the response when details were already loaded, without refetching', async () => {
      const { editDrawer } = contractsStore
      const contract = new ContractEntity(makeContract())
      action(() => editDrawer.openEditContractDrawer(contract))()

      const detailsStore = contractsStore.getDetailsStore('contract-1')
      action(() => detailsStore.applyUpdatedContract(makeContract()))()

      const updateSpy =
        environment.spies.contractsRestService.spyFor('updateContract')
      updateSpy.mockResolvedValue(
        makeContract({ contract_name: 'Updated Name' })
      )
      const detailsSpy =
        environment.spies.contractsRestService.spyFor('getContractDetails')
      vi.spyOn(contractsStore, 'refreshContracts').mockResolvedValue(undefined)

      await editDrawer.saveContract()

      expect(detailsStore.contractDetails?.contractName).toBe('Updated Name')
      expect(detailsSpy).not.toHaveBeenCalled()
    })

    it('does not populate details when they were never loaded', async () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()

      const updateSpy =
        environment.spies.contractsRestService.spyFor('updateContract')
      updateSpy.mockResolvedValue(makeContract())
      vi.spyOn(contractsStore, 'refreshContracts').mockResolvedValue(undefined)

      await editDrawer.saveContract()

      const detailsStore = contractsStore.getDetailsStore('contract-1')
      expect(detailsStore.contractDetails).toBeNull()
    })

    it('resolves successfully even if the follow-up grid refresh fails', async () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()

      const updateSpy =
        environment.spies.contractsRestService.spyFor('updateContract')
      updateSpy.mockResolvedValue(makeContract())
      vi.spyOn(contractsStore, 'refreshContracts').mockRejectedValue(
        new Error('network blip')
      )

      await expect(editDrawer.saveContract()).resolves.toBeUndefined()
      expect(editDrawer.hasUnsavedChanges).toBe(false)
    })

    it('rejects and stops saving when the update call fails', async () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(new ContractEntity(makeContract()))
      )()

      const updateSpy =
        environment.spies.contractsRestService.spyFor('updateContract')
      updateSpy.mockRejectedValue(new Error('server error'))

      await expect(editDrawer.saveContract()).rejects.toThrow('server error')
      expect(editDrawer.isSaving).toBe(false)
    })
  })

  describe('status field', () => {
    it('exposes the status and marks active/inactive as editable', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: 'active' }))
        )
      )()
      expect(editDrawer.status).toBe('active')
      expect(editDrawer.isStatusEditable).toBe(true)
    })

    it('treats draft/expired/absent statuses as read-only', () => {
      const { editDrawer } = contractsStore
      for (const status of ['draft', 'expired'] as const) {
        action(() =>
          editDrawer.openEditContractDrawer(
            new ContractEntity(makeContract({ status }))
          )
        )()
        expect(editDrawer.isStatusEditable).toBe(false)
      }
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: undefined }))
        )
      )()
      expect(editDrawer.status).toBeNull()
      expect(editDrawer.isStatusEditable).toBe(false)
    })

    it('keeps status editable even after all organizations are removed', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: 'active' }))
        )
      )()

      action(() => editDrawer.setOrganizationIds([]))()

      // The picker stays editable so the user can freely switch statuses;
      // the "no organizations" constraint is enforced by validateForm at save.
      expect(editDrawer.isStatusEditable).toBe(true)
    })

    it('validateForm reports a status error when activating with no organizations', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: 'active' }))
        )
      )()
      action(() => editDrawer.setOrganizationIds([]))()

      const isValid = action(() => editDrawer.validateForm())()

      expect(isValid).toBe(false)
      expect(editDrawer.hasFieldError('status')).toBe(true)
      expect(editDrawer.getFieldError('status')).toContain('organization')
    })

    it('does not report a status error when activating with at least one organization', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(
            makeContract({ status: 'active', organization_ids: ['org-1'] })
          )
        )
      )()

      const isValid = action(() => editDrawer.validateForm())()

      expect(isValid).toBe(true)
      expect(editDrawer.hasFieldError('status')).toBe(false)
    })

    it('clears the status error when the user toggles status or adds an organization', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: 'active' }))
        )
      )()
      action(() => editDrawer.setOrganizationIds([]))()
      action(() => editDrawer.validateForm())()
      expect(editDrawer.hasFieldError('status')).toBe(true)

      action(() => editDrawer.setStatus('inactive'))()
      expect(editDrawer.hasFieldError('status')).toBe(false)

      // And re-priming the error clears again when orgs are added back.
      action(() => editDrawer.setStatus('active'))()
      action(() => editDrawer.validateForm())()
      expect(editDrawer.hasFieldError('status')).toBe(true)
      action(() => editDrawer.setOrganizationIds(['org-1']))()
      expect(editDrawer.hasFieldError('status')).toBe(false)
    })

    it('setStatus updates the value and flags unsaved changes', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: 'active' }))
        )
      )()
      action(() => editDrawer.setStatus('inactive'))()
      expect(editDrawer.status).toBe('inactive')
      expect(editDrawer.hasUnsavedChanges).toBe(true)
    })

    it('includes the changed status in the update payload', async () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: 'active' }))
        )
      )()
      action(() => editDrawer.setStatus('inactive'))()

      const updateSpy =
        environment.spies.contractsRestService.spyFor('updateContract')
      updateSpy.mockResolvedValue(makeContract({ status: 'inactive' }))
      vi.spyOn(contractsStore, 'refreshContracts').mockResolvedValue(undefined)

      await editDrawer.saveContract()

      expect(updateSpy).toHaveBeenCalledWith(
        'contract-1',
        expect.objectContaining({ status: 'inactive' })
      )
    })

    it('omits status from the payload when the contract has no status', async () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ status: undefined }))
        )
      )()
      action(() => editDrawer.setContractName('Renamed'))()

      const updateSpy =
        environment.spies.contractsRestService.spyFor('updateContract')
      updateSpy.mockResolvedValue(makeContract({ status: undefined }))
      vi.spyOn(contractsStore, 'refreshContracts').mockResolvedValue(undefined)

      await editDrawer.saveContract()

      expect(updateSpy.mock.calls[0][1]).not.toHaveProperty('status')
    })
  })

  describe('initFromContractId', () => {
    it('populates the form from the details store when details are cached', () => {
      const { editDrawer } = contractsStore
      const detailsStore = contractsStore.getDetailsStore('contract-1')
      action(() =>
        detailsStore.applyUpdatedContract(
          makeContract({ contract_name: 'From Details Cache' })
        )
      )()

      const getContractByIdSpy =
        environment.spies.contractsRestService.spyFor('getContractById')

      action(() => editDrawer.initFromContractId('contract-1'))()

      expect(editDrawer.contractName).toBe('From Details Cache')
      expect(getContractByIdSpy).not.toHaveBeenCalled()
    })

    it('populates the form from the contracts list cache when details are not loaded', () => {
      const { editDrawer } = contractsStore
      action(() =>
        contractsStore.addContract(
          makeContract({ contract_name: 'From List Cache' })
        )
      )()

      const getContractByIdSpy =
        environment.spies.contractsRestService.spyFor('getContractById')

      action(() => editDrawer.initFromContractId('contract-1'))()

      expect(editDrawer.contractName).toBe('From List Cache')
      expect(getContractByIdSpy).not.toHaveBeenCalled()
    })

    it('falls back to fetching by ID when neither cache has the contract', async () => {
      const { editDrawer } = contractsStore
      const getContractByIdSpy =
        environment.spies.contractsRestService.spyFor('getContractById')
      getContractByIdSpy.mockResolvedValue(
        makeContract({ contract_name: 'From Fetch' })
      )

      action(() => editDrawer.initFromContractId('contract-1'))()

      await vi.waitFor(() => {
        expect(editDrawer.contractName).toBe('From Fetch')
      })
      expect(getContractByIdSpy).toHaveBeenCalledWith('contract-1')
    })

    it('short-circuits when the drawer is already open on the same contract', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ contract_name: 'User Edit' }))
        )
      )()
      action(() => editDrawer.setContractName('User Edit In Progress'))()

      // Seed a cache entry that would overwrite the user's edit if the store
      // did not short-circuit.
      const detailsStore = contractsStore.getDetailsStore('contract-1')
      action(() =>
        detailsStore.applyUpdatedContract(
          makeContract({ contract_name: 'From Details Cache' })
        )
      )()

      action(() => editDrawer.initFromContractId('contract-1'))()

      expect(editDrawer.contractName).toBe('User Edit In Progress')
    })

    it('repopulates after the drawer has closed even if drawerStore.data is not yet cleared', () => {
      const { editDrawer } = contractsStore
      action(() =>
        editDrawer.openEditContractDrawer(
          new ContractEntity(makeContract({ contract_name: 'Original' }))
        )
      )()
      action(() => editDrawer.setContractName('Discarded Edit'))()
      // Simulate the drawer being closed; drawerStore.data still holds the
      // contract until the close animation timeout fires (~300ms), so the
      // short-circuit must be gated on isOpen, not just data.id.
      action(() => editDrawer.drawerStore.closeWithoutNavigation())()

      const detailsStore = contractsStore.getDetailsStore('contract-1')
      action(() =>
        detailsStore.applyUpdatedContract(
          makeContract({ contract_name: 'Fresh From Cache' })
        )
      )()

      action(() => editDrawer.initFromContractId('contract-1'))()

      expect(editDrawer.contractName).toBe('Fresh From Cache')
    })

    it('ignores a stale fetch resolve after switching to a different contract', async () => {
      const { editDrawer } = contractsStore
      const getContractByIdSpy =
        environment.spies.contractsRestService.spyFor('getContractById')

      let resolveFirst: (value: ContractDomain.Contract) => void = () => {
        throw new Error('resolveFirst not assigned')
      }
      getContractByIdSpy.mockImplementationOnce(
        () =>
          new Promise<ContractDomain.Contract>(resolve => {
            resolveFirst = resolve
          })
      )
      getContractByIdSpy.mockResolvedValueOnce(
        makeContract({ id: 'contract-2', contract_name: 'Second' })
      )

      action(() => editDrawer.initFromContractId('contract-1'))()
      action(() => editDrawer.initFromContractId('contract-2'))()

      await vi.waitFor(() => {
        expect(editDrawer.contractName).toBe('Second')
      })

      // Resolving the first (now stale) fetch should not overwrite the newer
      // contract-2 form state.
      resolveFirst(makeContract({ id: 'contract-1', contract_name: 'First' }))
      await Promise.resolve()
      await Promise.resolve()

      expect(editDrawer.contractName).toBe('Second')
    })
  })
})

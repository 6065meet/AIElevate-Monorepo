import { action } from 'mobx'
import { beforeEach, describe, expect, it } from 'vitest'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { createTestContext } from '@/src/test/createTestContext'
import type { RootStore } from '../RootStore'
import { StandardChargeDetailStore } from '../StandardChargeDetailStore'

describe('StandardChargeDetailStore', () => {
  const testContext = createTestContext()
  let rootStore: RootStore
  let environment: ReturnType<typeof testContext.createEnvironment>

  beforeEach(() => {
    testContext.restoreAll()
    environment = testContext.createEnvironment()
    rootStore = testContext.createStores().rootStore
  })

  function createStore(
    mode: ConstructorParameters<
      typeof StandardChargeDetailStore
    >[1]['mode'] = 'create'
  ): StandardChargeDetailStore {
    return new StandardChargeDetailStore(rootStore, { mode })
  }

  describe('isSaveButtonDisabled', () => {
    it('should be false by default in create mode', () => {
      const store = createStore('create')

      expect(store.isSaveButtonDisabled).toBe(false)
    })

    it('should be true when isSaving is true', () => {
      const store = createStore('create')

      action(() => store.setSaving(true))()

      expect(store.isSaveButtonDisabled).toBe(true)
    })

    it('should be false again once isSaving returns to false', () => {
      const store = createStore('create')

      action(() => store.setSaving(true))()
      expect(store.isSaveButtonDisabled).toBe(true)

      action(() => store.setSaving(false))()
      expect(store.isSaveButtonDisabled).toBe(false)
    })

    it('should remain false even when there are validation errors', () => {
      const store = createStore('create')

      // validateForm() on an empty create-mode form produces required-field errors
      action(() => store.validateForm())()

      expect(store.isSaveButtonDisabled).toBe(false)
    })

    it('should be true when isSaving is true regardless of validation errors', () => {
      const store = createStore('create')

      action(() => {
        store.setSaving(true)
        store.validateForm()
      })()

      expect(store.isSaveButtonDisabled).toBe(true)
    })
  })

  describe('validateForm (numeric fields)', () => {
    const MINIMUM_ALLOWED_NUMERIC_VALUE = '0.01'
    const BELOW_MINIMUM_NUMERIC_VALUE = '0.001'

    function fillRequiredFields(store: StandardChargeDetailStore) {
      action(() => {
        store.updateFormField('codeType', 'CPT')
        store.updateFormField('code', '99213')
        store.updateFormField('description', 'Office Visit')
        store.updateFormField('payerId', 'payer-1')
        store.updateFormField('plan', 'PPO')
        store.updateFormField('methodology', 'fee schedule')
        store.updateFormField('setting', 'outpatient')
      })()
    }

    const positiveNumericFields: Array<{
      field:
        | 'contractedRate'
        | 'minimumCharge'
        | 'maximumCharge'
        | 'estimatedAmount'
        | 'discountedCash'
        | 'grossCharge'
        | 'standardChargePercentage'
      label: string
    }> = [
      { field: 'contractedRate', label: 'contractedRate' },
      { field: 'minimumCharge', label: 'minimumCharge' },
      { field: 'maximumCharge', label: 'maximumCharge' },
      { field: 'estimatedAmount', label: 'estimatedAmount' },
      { field: 'discountedCash', label: 'discountedCash' },
      { field: 'grossCharge', label: 'grossCharge' },
      {
        field: 'standardChargePercentage',
        label: 'standardChargePercentage'
      }
    ]

    for (const { field, label } of positiveNumericFields) {
      it(`should reject non-numeric text in ${label}`, () => {
        const store = createStore('create')
        fillRequiredFields(store)
        action(() => store.updateFormField(field, 'abc'))()

        const isValid = action(() => store.validateForm())()

        expect(isValid).toBe(false)
        expect(store.fieldValidation[field]?.isInvalid).toBe(true)
      })

      it(`should reject zero in ${label}`, () => {
        const store = createStore('create')
        fillRequiredFields(store)
        action(() => store.updateFormField(field, '0'))()

        const isValid = action(() => store.validateForm())()

        expect(isValid).toBe(false)
        expect(store.fieldValidation[field]?.isInvalid).toBe(true)
      })

      it(`should reject negative values in ${label}`, () => {
        const store = createStore('create')
        fillRequiredFields(store)
        action(() => store.updateFormField(field, '-5'))()

        const isValid = action(() => store.validateForm())()

        expect(isValid).toBe(false)
        expect(store.fieldValidation[field]?.isInvalid).toBe(true)
      })

      it(`should reject values below 0.01 in ${label}`, () => {
        const store = createStore('create')
        fillRequiredFields(store)
        action(() =>
          store.updateFormField(field, BELOW_MINIMUM_NUMERIC_VALUE)
        )()

        const isValid = action(() => store.validateForm())()

        expect(isValid).toBe(false)
        expect(store.fieldValidation[field]?.isInvalid).toBe(true)
      })

      it(`should accept exactly 0.01 in ${label}`, () => {
        const store = createStore('create')
        fillRequiredFields(store)
        action(() =>
          store.updateFormField(field, MINIMUM_ALLOWED_NUMERIC_VALUE)
        )()

        const isValid = action(() => store.validateForm())()

        expect(isValid).toBe(true)
        expect(store.fieldValidation[field]).toBeUndefined()
      })

      it(`should accept positive values in ${label}`, () => {
        const store = createStore('create')
        fillRequiredFields(store)
        action(() => store.updateFormField(field, '50.5'))()

        const isValid = action(() => store.validateForm())()

        expect(isValid).toBe(true)
        expect(store.fieldValidation[field]).toBeUndefined()
      })
    }

    it('should accept values over 100 for standardChargePercentage', () => {
      const store = createStore('create')
      fillRequiredFields(store)
      action(() => store.updateFormField('standardChargePercentage', '150'))()

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(true)
      expect(store.fieldValidation.standardChargePercentage).toBeUndefined()
    })

    it('should show the exact minimum-bound message from schema metadata', () => {
      const store = createStore('create')
      fillRequiredFields(store)
      action(() =>
        store.updateFormField('contractedRate', BELOW_MINIMUM_NUMERIC_VALUE)
      )()

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(false)
      expect(store.fieldValidation.contractedRate?.errorMessage).toBe(
        'Value must be greater than or equal to 0.01'
      )
    })

    it('should accept empty standardChargePercentage (field is optional)', () => {
      const store = createStore('create')
      fillRequiredFields(store)

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(true)
      expect(store.fieldValidation.standardChargePercentage).toBeUndefined()
    })
  })

  describe('saveCharge', () => {
    function fillRequiredFields(store: StandardChargeDetailStore) {
      action(() => {
        store.updateFormField('codeType', 'CPT')
        store.updateFormField('code', '99213')
        store.updateFormField('description', 'Office Visit')
        store.updateFormField('payerId', 'payer-1')
        store.updateFormField('plan', 'PPO')
        store.updateFormField('methodology', 'fee schedule')
        store.updateFormField('setting', 'outpatient')
      })()
    }

    function createCharge(
      overrides?: Partial<ContractDomain.ContractStandardCharge>
    ): ContractDomain.ContractStandardCharge {
      return {
        id: 'charge-1',
        contract_id: 'contract-1',
        description: 'Office Visit',
        code_type: 'CPT',
        code: '99213',
        setting: 'outpatient',
        payer_id: 'payer-1',
        plan_type: 'PPO',
        methodology: 'fee schedule',
        ...overrides
      }
    }

    it('rejects create save when contract id cannot be resolved', async () => {
      const store = createStore('create')
      fillRequiredFields(store)

      const createSpy = environment.spies.contractsRestService.spyFor(
        'createStandardCharge'
      )

      await expect(store.saveCharge()).rejects.toThrow()
      expect(createSpy).not.toHaveBeenCalled()
    })

    it('rejects create save when payload violates schema even if validateForm was skipped', async () => {
      const store = new StandardChargeDetailStore(rootStore, {
        mode: 'create',
        contractId: 'contract-1'
      })
      fillRequiredFields(store)
      action(() => store.updateFormField('contractedRate', '0'))()

      const createSpy = environment.spies.contractsRestService.spyFor(
        'createStandardCharge'
      )

      await expect(store.saveCharge()).rejects.toThrow()
      expect(createSpy).not.toHaveBeenCalled()
    })

    it('rejects create save when numeric field is non-numeric text even if validateForm was skipped', async () => {
      const store = new StandardChargeDetailStore(rootStore, {
        mode: 'create',
        contractId: 'contract-1'
      })
      fillRequiredFields(store)
      action(() => store.updateFormField('contractedRate', 'abc'))()

      const createSpy = environment.spies.contractsRestService.spyFor(
        'createStandardCharge'
      )

      await expect(store.saveCharge()).rejects.toThrow()
      expect(createSpy).not.toHaveBeenCalled()
    })

    it('rejects create save when numeric field is non-finite even if validateForm was skipped', async () => {
      const store = new StandardChargeDetailStore(rootStore, {
        mode: 'create',
        contractId: 'contract-1'
      })
      fillRequiredFields(store)
      action(() => store.updateFormField('contractedRate', '1e309'))()

      const createSpy = environment.spies.contractsRestService.spyFor(
        'createStandardCharge'
      )

      await expect(store.saveCharge()).rejects.toThrow()
      expect(createSpy).not.toHaveBeenCalled()
    })

    it('saves update mode through updateStandardCharge and syncs charge entity', async () => {
      const store = new StandardChargeDetailStore(rootStore, { mode: 'edit' })

      const loadSpy =
        environment.spies.contractsRestService.spyFor('getChargeById')
      const updateSpy = environment.spies.contractsRestService.spyFor(
        'updateStandardCharge'
      )

      loadSpy.mockResolvedValue(createCharge())
      updateSpy.mockResolvedValue(
        createCharge({ description: 'Updated Office Visit' })
      )

      await store.loadCharge('charge-1', 'contract-1')
      action(() =>
        store.updateFormField('description', 'Updated Office Visit')
      )()

      const operation = await store.saveCharge()

      expect(operation).toBe('update')
      expect(updateSpy).toHaveBeenCalledTimes(1)
      expect(store.charge?.description).toBe('Updated Office Visit')
    })

    it('sends null (not omitted) for optional fields blanked out by the user', async () => {
      const store = new StandardChargeDetailStore(rootStore, { mode: 'edit' })

      const loadSpy =
        environment.spies.contractsRestService.spyFor('getChargeById')
      const updateSpy = environment.spies.contractsRestService.spyFor(
        'updateStandardCharge'
      )

      const existingCharge = createCharge({
        payer_name: 'Acme Health',
        minimum_charge: 10,
        maximum_charge: 20,
        estimated_amount: 15,
        discounted_cash: 12,
        gross_charge: 25,
        standard_charge_percentage: 0.5,
        standard_charge_algorithm: 'percent of billed',
        drug_unit_of_measurement: '5',
        drug_type_of_measurement: 'ML',
        additional_generic_notes: 'Generic note',
        additional_payer_notes: 'Payer note',
        modifiers: '50'
      })

      loadSpy.mockResolvedValue(existingCharge)
      updateSpy.mockResolvedValue(existingCharge)

      await store.loadCharge('charge-1', 'contract-1')

      action(() => {
        store.updateFormField('payerName', '')
        store.updateFormField('minimumCharge', '')
        store.updateFormField('maximumCharge', '')
        store.updateFormField('estimatedAmount', '')
        store.updateFormField('discountedCash', '')
        store.updateFormField('grossCharge', '')
        store.updateFormField('standardChargePercentage', '')
        store.updateFormField('standardChargeAlgorithm', '')
        store.updateFormField('drugUnitOfMeasurement', '')
        store.updateFormField('drugTypeOfMeasurement', '')
        store.updateFormField('additionalGenericNotes', '')
        store.updateFormField('additionalPayerNotes', '')
        store.updateFormField('modifiers', '')
      })()

      await store.saveCharge()

      expect(updateSpy).toHaveBeenCalledTimes(1)
      const [, payload] = updateSpy.mock.calls[0]
      expect(payload).toMatchObject({
        payer_name: null,
        minimum_charge: null,
        maximum_charge: null,
        estimated_amount: null,
        discounted_cash: null,
        gross_charge: null,
        standard_charge_percentage: null,
        standard_charge_algorithm: null,
        drug_unit_of_measurement: null,
        drug_type_of_measurement: null,
        additional_generic_notes: null,
        additional_payer_notes: null,
        modifiers: null
      })
    })
  })
})

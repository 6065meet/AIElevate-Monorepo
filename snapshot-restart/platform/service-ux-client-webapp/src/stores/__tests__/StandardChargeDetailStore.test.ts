import { action } from 'mobx'
import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import type { RootStore } from '../RootStore'
import { StandardChargeDetailStore } from '../StandardChargeDetailStore'

describe('StandardChargeDetailStore', () => {
  const testContext = createTestContext()
  let rootStore: RootStore

  beforeEach(() => {
    testContext.restoreAll()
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

  describe('validateForm (standardChargePercentage)', () => {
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

    it('should reject non-numeric text in standardChargePercentage', () => {
      const store = createStore('create')
      fillRequiredFields(store)
      action(() => store.updateFormField('standardChargePercentage', 'abc'))()

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(false)
      expect(store.fieldValidation.standardChargePercentage?.isInvalid).toBe(
        true
      )
    })

    it('should reject zero for standardChargePercentage', () => {
      const store = createStore('create')
      fillRequiredFields(store)
      action(() => store.updateFormField('standardChargePercentage', '0'))()

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(false)
      expect(store.fieldValidation.standardChargePercentage?.isInvalid).toBe(
        true
      )
    })

    it('should reject negative values for standardChargePercentage', () => {
      const store = createStore('create')
      fillRequiredFields(store)
      action(() => store.updateFormField('standardChargePercentage', '-5'))()

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(false)
      expect(store.fieldValidation.standardChargePercentage?.isInvalid).toBe(
        true
      )
    })

    it('should accept a valid positive number for standardChargePercentage', () => {
      const store = createStore('create')
      fillRequiredFields(store)
      action(() => store.updateFormField('standardChargePercentage', '50.5'))()

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(true)
      expect(store.fieldValidation.standardChargePercentage).toBeUndefined()
    })

    it('should accept values over 100 for standardChargePercentage', () => {
      const store = createStore('create')
      fillRequiredFields(store)
      action(() => store.updateFormField('standardChargePercentage', '150'))()

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(true)
      expect(store.fieldValidation.standardChargePercentage).toBeUndefined()
    })

    it('should accept empty standardChargePercentage (field is optional)', () => {
      const store = createStore('create')
      fillRequiredFields(store)

      const isValid = action(() => store.validateForm())()

      expect(isValid).toBe(true)
      expect(store.fieldValidation.standardChargePercentage).toBeUndefined()
    })
  })
})

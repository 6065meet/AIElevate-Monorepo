import { beforeEach, describe, expect, it } from 'vitest'
import { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { createTestContext } from '@/src/test/createTestContext'
import { ContractChargeEditFormStore } from '../ContractChargeEditFormStore'
import type { RootStore } from '../RootStore'

describe('ContractChargeEditFormStore', () => {
  const testContext = createTestContext()
  let rootStore: RootStore
  let formStore: ContractChargeEditFormStore

  beforeEach(() => {
    testContext.restoreAll()
    rootStore = testContext.createStores().rootStore
    formStore = new ContractChargeEditFormStore(rootStore)
  })

  describe('initialization', () => {
    it('should initialize with default values', () => {
      expect(formStore.isEditMode).toBe(false)
      expect(formStore.isCreateMode).toBe(false)
      expect(formStore.isDuplicateMode).toBe(false)
      expect(formStore.formData).toBeNull()
      expect(formStore.originalFormData).toBeNull()
      expect(formStore.isSaving).toBe(false)
      expect(formStore.hasUnsavedChanges).toBe(false)
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)
    })
  })

  describe('enterEditMode', () => {
    it('should set edit mode flags correctly', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterEditMode(charge)

      expect(formStore.isEditMode).toBe(true)
      expect(formStore.isCreateMode).toBe(false)
      expect(formStore.isDuplicateMode).toBe(false)
    })

    it('should populate form data from charge entity', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient',
        minimum_charge: 100.0,
        maximum_charge: 200.0,
        drug_unit_of_measurement: '10',
        drug_type_of_measurement: 'ML',
        additional_generic_notes: 'Generic notes',
        additional_payer_notes: 'Payer notes'
      })

      formStore.enterEditMode(charge)

      expect(formStore.formData).toEqual({
        codeType: 'CPT',
        code: '99213',
        payerId: 'payer-1',
        payerName: '',
        description: 'Office Visit',
        contractedRate: '150',
        plan: 'PPO',
        methodology: 'fee schedule',
        standardChargeAlgorithm: '',
        setting: 'outpatient',
        minimumCharge: '100',
        maximumCharge: '200',
        estimatedAmount: '',
        discountedCash: '',
        grossCharge: '',
        standardChargePercentage: '',
        drugUnitOfMeasurement: '10',
        drugTypeOfMeasurement: 'ML',
        additionalGenericNotes: 'Generic notes',
        additionalPayerNotes: 'Payer notes',
        modifiers: ''
      })
    })

    it('should store original form data for comparison', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterEditMode(charge)

      expect(formStore.originalFormData).toEqual(formStore.formData)
      expect(formStore.hasUnsavedChanges).toBe(false)
    })
  })

  describe('enterCreateMode', () => {
    it('should set create mode flags correctly', () => {
      formStore.enterCreateMode()

      expect(formStore.isEditMode).toBe(false)
      expect(formStore.isCreateMode).toBe(true)
      expect(formStore.isDuplicateMode).toBe(false)
    })

    it('should initialize with empty form data', () => {
      formStore.enterCreateMode()

      expect(formStore.formData).toEqual({
        codeType: '',
        code: '',
        payerId: '',
        payerName: '',
        description: '',
        contractedRate: '',
        plan: '',
        methodology: '',
        standardChargeAlgorithm: '',
        setting: '',
        minimumCharge: '',
        maximumCharge: '',
        estimatedAmount: '',
        discountedCash: '',
        grossCharge: '',
        standardChargePercentage: '',
        drugUnitOfMeasurement: '',
        drugTypeOfMeasurement: '',
        additionalGenericNotes: '',
        additionalPayerNotes: '',
        modifiers: ''
      })
    })

    it('should pre-populate payer ID when provided', () => {
      formStore.enterCreateMode('payer-123')

      expect(formStore.formData?.payerId).toBe('payer-123')
      expect(formStore.originalFormData?.payerId).toBe('payer-123')
    })

    it('should not show unsaved changes for empty form', () => {
      formStore.enterCreateMode()

      expect(formStore.hasAnyValuesInCreateMode).toBe(false)
    })
  })

  describe('enterDuplicateMode', () => {
    it('should set duplicate mode flags correctly', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)

      expect(formStore.isEditMode).toBe(false)
      expect(formStore.isCreateMode).toBe(true)
      expect(formStore.isDuplicateMode).toBe(true)
    })

    it('should populate form data from source charge', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'HCPCS',
        code: 'A0428',
        payer_id: 'payer-2',
        description: 'Ambulance Service',
        standard_charge_dollar: 500.0,
        plan_type: 'HMO',
        methodology: 'case rate',
        setting: 'inpatient',
        minimum_charge: 400.0,
        maximum_charge: 600.0,
        estimated_amount: 550.0,
        discounted_cash: 475.0,
        gross_charge: 520.0,
        drug_unit_of_measurement: '5',
        drug_type_of_measurement: 'GM',
        additional_generic_notes: 'Test generic notes',
        additional_payer_notes: 'Test payer notes'
      })

      formStore.enterDuplicateMode(charge)

      expect(formStore.formData).toEqual({
        codeType: 'HCPCS',
        code: 'A0428',
        payerId: 'payer-2',
        payerName: '',
        description: 'Ambulance Service',
        contractedRate: '500',
        plan: 'HMO',
        methodology: 'case rate',
        standardChargeAlgorithm: '',
        setting: 'inpatient',
        minimumCharge: '400',
        maximumCharge: '600',
        estimatedAmount: '550',
        discountedCash: '475',
        grossCharge: '520',
        standardChargePercentage: '',
        drugUnitOfMeasurement: '5',
        drugTypeOfMeasurement: 'GM',
        additionalGenericNotes: 'Test generic notes',
        additionalPayerNotes: 'Test payer notes',
        modifiers: ''
      })
    })

    it('should store original form data for duplicate validation', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)

      expect(formStore.originalFormData).toEqual(formStore.formData)
      // In duplicate mode, form starts identical to original
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)
    })

    it('should handle charge with null/undefined optional fields', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
        // All optional fields omitted
      })

      formStore.enterDuplicateMode(charge)

      expect(formStore.formData?.minimumCharge).toBe('')
      expect(formStore.formData?.maximumCharge).toBe('')
      expect(formStore.formData?.estimatedAmount).toBe('')
      expect(formStore.formData?.discountedCash).toBe('')
      expect(formStore.formData?.grossCharge).toBe('')
      expect(formStore.formData?.drugUnitOfMeasurement).toBe('')
      expect(formStore.formData?.drugTypeOfMeasurement).toBe('')
      expect(formStore.formData?.additionalGenericNotes).toBe('')
      expect(formStore.formData?.additionalPayerNotes).toBe('')
    })

    it('should detect changes after modifying a field in duplicate mode', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)

      // Modify a field
      formStore.updateFormField('code', '99214')

      expect(formStore.hasAnyValuesInCreateMode).toBe(true)
    })

    it('should treat duplicate mode as create mode for save operations', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)

      // Should be treated as create mode
      expect(formStore.isCreateMode).toBe(true)
      // But also marked as duplicate
      expect(formStore.isDuplicateMode).toBe(true)
    })
  })

  describe('exitEditMode', () => {
    it('should clear all state when exiting edit mode', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterEditMode(charge)
      formStore.exitEditMode()

      expect(formStore.isEditMode).toBe(false)
      expect(formStore.isCreateMode).toBe(false)
      expect(formStore.isDuplicateMode).toBe(false)
      expect(formStore.formData).toBeNull()
      expect(formStore.originalFormData).toBeNull()
      expect(formStore.isSaving).toBe(false)
    })

    it('should clear duplicate mode state', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)
      expect(formStore.isDuplicateMode).toBe(true)

      formStore.exitEditMode()
      expect(formStore.isDuplicateMode).toBe(false)
    })
  })

  describe('updateFormField', () => {
    it('should update a field in the form data', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('code', '99214')

      expect(formStore.formData?.code).toBe('99214')
    })

    it('should detect changes after updating a field', () => {
      formStore.enterCreateMode()
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)

      formStore.updateFormField('description', 'New description')

      expect(formStore.hasAnyValuesInCreateMode).toBe(true)
    })

    it('should not update if form data is null', () => {
      expect(formStore.formData).toBeNull()
      formStore.updateFormField('code', '99214')
      expect(formStore.formData).toBeNull()
    })
  })

  describe('hasUnsavedChanges', () => {
    it('should return false in edit mode with no changes', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterEditMode(charge)
      expect(formStore.hasUnsavedChanges).toBe(false)
    })

    it('should return true in edit mode after making changes', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterEditMode(charge)
      formStore.updateFormField('description', 'Updated description')

      expect(formStore.hasUnsavedChanges).toBe(true)
    })

    it('should return false in create mode', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('code', '99214')

      // hasUnsavedChanges is only for edit mode
      expect(formStore.hasUnsavedChanges).toBe(false)
    })

    it('should return false in duplicate mode', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)
      formStore.updateFormField('code', '99214')

      // hasUnsavedChanges is only for edit mode
      expect(formStore.hasUnsavedChanges).toBe(false)
    })
  })

  describe('hasAnyValuesInCreateMode', () => {
    it('should return false for empty create form', () => {
      formStore.enterCreateMode()
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)
    })

    it('should return true after entering any value in create mode', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('code', '99214')

      expect(formStore.hasAnyValuesInCreateMode).toBe(true)
    })

    it('should return false in duplicate mode with no changes', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)
    })

    it('should return true in duplicate mode after making changes', () => {
      const charge = new ContractChargeEntity({
        id: 'charge-1',
        contract_id: 'contract-1',
        code_type: 'CPT',
        code: '99213',
        payer_id: 'payer-1',
        description: 'Office Visit',
        standard_charge_dollar: 150.0,
        plan_type: 'PPO',
        methodology: 'fee schedule',
        setting: 'outpatient'
      })

      formStore.enterDuplicateMode(charge)
      formStore.updateFormField('code', '99214')

      expect(formStore.hasAnyValuesInCreateMode).toBe(true)
    })

    it('should handle pre-populated payer ID correctly', () => {
      formStore.enterCreateMode('payer-123')
      // Pre-populated payer ID should not count as "changed"
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)

      formStore.updateFormField('code', '99214')
      expect(formStore.hasAnyValuesInCreateMode).toBe(true)
    })
  })

  describe('setSaving', () => {
    it('should set saving state to true', () => {
      formStore.setSaving(true)
      expect(formStore.isSaving).toBe(true)
    })

    it('should set saving state to false', () => {
      formStore.setSaving(true)
      formStore.setSaving(false)
      expect(formStore.isSaving).toBe(false)
    })
  })

  describe('validateForm', () => {
    it('should return false for empty form', () => {
      formStore.enterCreateMode()
      const isValid = formStore.validateForm()

      expect(isValid).toBe(false)
      expect(Object.keys(formStore.fieldValidation).length).toBeGreaterThan(0)
    })

    it('should validate required fields', () => {
      formStore.enterCreateMode()
      formStore.validateForm()

      // Check that required fields are marked as invalid
      expect(formStore.fieldValidation.codeType?.isInvalid).toBe(true)
      expect(formStore.fieldValidation.code?.isInvalid).toBe(true)
      expect(formStore.fieldValidation.description?.isInvalid).toBe(true)
      expect(formStore.fieldValidation.payerId?.isInvalid).toBe(true)
      expect(formStore.fieldValidation.plan?.isInvalid).toBe(true)
      expect(formStore.fieldValidation.methodology?.isInvalid).toBe(true)
      expect(formStore.fieldValidation.setting?.isInvalid).toBe(true)
    })

    it('should return true when all required fields are filled', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('codeType', 'CPT')
      formStore.updateFormField('code', '99213')
      formStore.updateFormField('description', 'Office Visit')
      formStore.updateFormField('payerId', 'payer-1')
      formStore.updateFormField('plan', 'PPO')
      formStore.updateFormField('methodology', 'fee schedule')
      formStore.updateFormField('setting', 'outpatient')

      const isValid = formStore.validateForm()

      expect(isValid).toBe(true)
      expect(Object.keys(formStore.fieldValidation).length).toBe(0)
    })

    it('should not validate optional fields', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('codeType', 'CPT')
      formStore.updateFormField('code', '99213')
      formStore.updateFormField('description', 'Office Visit')
      formStore.updateFormField('payerId', 'payer-1')
      formStore.updateFormField('plan', 'PPO')
      formStore.updateFormField('methodology', 'fee schedule')
      formStore.updateFormField('setting', 'outpatient')
      // Leave optional fields empty

      const isValid = formStore.validateForm()

      expect(isValid).toBe(true)
      expect(formStore.fieldValidation.contractedRate).toBeUndefined()
      expect(formStore.fieldValidation.minimumCharge).toBeUndefined()
      expect(formStore.fieldValidation.maximumCharge).toBeUndefined()
    })

    it('should accept percentage values over 100', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('codeType', 'CPT')
      formStore.updateFormField('code', '99213')
      formStore.updateFormField('description', 'Office Visit')
      formStore.updateFormField('payerId', 'payer-1')
      formStore.updateFormField('plan', 'PPO')
      formStore.updateFormField('methodology', 'fee schedule')
      formStore.updateFormField('setting', 'outpatient')
      formStore.updateFormField('standardChargePercentage', '150') // Valid: > 100 is now allowed

      const isValid = formStore.validateForm()

      expect(isValid).toBe(true)
      expect(
        formStore.fieldValidation.standardChargePercentage?.isInvalid
      ).toBeUndefined()
    })

    it('should validate percentage field rejects negative values', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('codeType', 'CPT')
      formStore.updateFormField('code', '99213')
      formStore.updateFormField('description', 'Office Visit')
      formStore.updateFormField('payerId', 'payer-1')
      formStore.updateFormField('plan', 'PPO')
      formStore.updateFormField('methodology', 'fee schedule')
      formStore.updateFormField('setting', 'outpatient')
      formStore.updateFormField('standardChargePercentage', '-10') // Invalid: < 0

      const isValid = formStore.validateForm()

      expect(isValid).toBe(false)
      expect(
        formStore.fieldValidation.standardChargePercentage?.isInvalid
      ).toBe(true)
    })

    it('should validate percentage field rejects zero', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('codeType', 'CPT')
      formStore.updateFormField('code', '99213')
      formStore.updateFormField('description', 'Office Visit')
      formStore.updateFormField('payerId', 'payer-1')
      formStore.updateFormField('plan', 'PPO')
      formStore.updateFormField('methodology', 'fee schedule')
      formStore.updateFormField('setting', 'outpatient')
      formStore.updateFormField('standardChargePercentage', '0') // Invalid: must be gt(0) per schema

      const isValid = formStore.validateForm()

      expect(isValid).toBe(false)
      expect(
        formStore.fieldValidation.standardChargePercentage?.isInvalid
      ).toBe(true)
    })

    it('should validate percentage field rejects non-numeric text', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('codeType', 'CPT')
      formStore.updateFormField('code', '99213')
      formStore.updateFormField('description', 'Office Visit')
      formStore.updateFormField('payerId', 'payer-1')
      formStore.updateFormField('plan', 'PPO')
      formStore.updateFormField('methodology', 'fee schedule')
      formStore.updateFormField('setting', 'outpatient')
      formStore.updateFormField('standardChargePercentage', 'abc') // Invalid: not a number

      const isValid = formStore.validateForm()

      expect(isValid).toBe(false)
      expect(
        formStore.fieldValidation.standardChargePercentage?.isInvalid
      ).toBe(true)
    })

    it('should accept valid percentage values', () => {
      formStore.enterCreateMode()
      formStore.updateFormField('codeType', 'CPT')
      formStore.updateFormField('code', '99213')
      formStore.updateFormField('description', 'Office Visit')
      formStore.updateFormField('payerId', 'payer-1')
      formStore.updateFormField('plan', 'PPO')
      formStore.updateFormField('methodology', 'fee schedule')
      formStore.updateFormField('setting', 'outpatient')
      formStore.updateFormField('standardChargePercentage', '50.5') // Valid

      const isValid = formStore.validateForm()

      expect(isValid).toBe(true)
      expect(formStore.fieldValidation.standardChargePercentage).toBeUndefined()
    })
  })

  describe('clearFieldValidation', () => {
    it('should clear validation for a specific field', () => {
      formStore.enterCreateMode()
      formStore.validateForm()

      expect(formStore.fieldValidation.code?.isInvalid).toBe(true)

      formStore.clearFieldValidation('code')

      expect(formStore.fieldValidation.code).toBeUndefined()
    })
  })

  describe('setInitialFormFieldValue', () => {
    it('should set value in both form data and original data', () => {
      formStore.enterCreateMode()
      formStore.setInitialFormFieldValue('payerId', 'payer-123')

      expect(formStore.formData?.payerId).toBe('payer-123')
      expect(formStore.originalFormData?.payerId).toBe('payer-123')
      // Should not count as a change
      expect(formStore.hasAnyValuesInCreateMode).toBe(false)
    })

    it('should not update if form data is null', () => {
      expect(formStore.formData).toBeNull()
      formStore.setInitialFormFieldValue('payerId', 'payer-123')
      expect(formStore.formData).toBeNull()
    })
  })
})

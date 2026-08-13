import { CalendarDate } from '@internationalized/date'
import { beforeEach, describe, expect, it } from 'vitest'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { createTestContext } from '@/src/test/createTestContext'
import {
  type ContractCommonFormValues,
  ContractValidationErrorCode,
  validateContractCommonFields
} from '../contractFormValidation'

describe('validateContractCommonFields', () => {
  const testContext = createTestContext()
  let t: UseTypedI18n['t']

  beforeEach(() => {
    testContext.restoreAll()
    const rootStore = testContext.createStores().rootStore
    t = rootStore.i18nHelpers.t
  })

  function makeValues(
    overrides: Partial<ContractCommonFormValues> = {}
  ): ContractCommonFormValues {
    return {
      contractName: 'Test Contract',
      payer: 'payer-1',
      organizationIds: ['org-1'],
      effectiveDate: new CalendarDate(2024, 1, 1),
      endDate: new CalendarDate(2024, 12, 31),
      ...overrides
    }
  }

  it('returns no errors for fully valid values', () => {
    const errors = validateContractCommonFields(makeValues(), t)
    expect(errors).toEqual([])
  })

  it('requires a non-blank contract name', () => {
    const errors = validateContractCommonFields(
      makeValues({ contractName: '   ' }),
      t
    )
    expect(errors).toContainEqual(
      expect.objectContaining({
        field: 'contractName',
        code: ContractValidationErrorCode.REQUIRED
      })
    )
  })

  it('requires a payer', () => {
    const errors = validateContractCommonFields(makeValues({ payer: '' }), t)
    expect(errors).toContainEqual(
      expect.objectContaining({
        field: 'payer',
        code: ContractValidationErrorCode.REQUIRED
      })
    )
  })

  it('requires at least one organization', () => {
    const errors = validateContractCommonFields(
      makeValues({ organizationIds: [] }),
      t
    )
    expect(errors).toContainEqual(
      expect.objectContaining({
        field: 'organization',
        code: ContractValidationErrorCode.REQUIRED
      })
    )
  })

  it('requires an effective date', () => {
    const errors = validateContractCommonFields(
      makeValues({ effectiveDate: null }),
      t
    )
    expect(errors).toContainEqual(
      expect.objectContaining({
        field: 'effectiveDate',
        code: ContractValidationErrorCode.REQUIRED
      })
    )
  })

  it('requires an end date', () => {
    const errors = validateContractCommonFields(
      makeValues({ endDate: null }),
      t
    )
    expect(errors).toContainEqual(
      expect.objectContaining({
        field: 'endDate',
        code: ContractValidationErrorCode.REQUIRED
      })
    )
  })

  it('rejects an end date on or before the effective date', () => {
    const errors = validateContractCommonFields(
      makeValues({
        effectiveDate: new CalendarDate(2024, 6, 1),
        endDate: new CalendarDate(2024, 6, 1)
      }),
      t
    )
    expect(errors).toContainEqual(
      expect.objectContaining({
        field: 'endDate',
        code: ContractValidationErrorCode.INVALID_DATE_RANGE
      })
    )
  })

  it('accepts an end date after the effective date', () => {
    const errors = validateContractCommonFields(
      makeValues({
        effectiveDate: new CalendarDate(2024, 6, 1),
        endDate: new CalendarDate(2024, 6, 2)
      }),
      t
    )
    expect(errors).toEqual([])
  })

  it('collects every error when firstOnly is false (default)', () => {
    const errors = validateContractCommonFields(
      makeValues({
        contractName: '',
        payer: '',
        organizationIds: [],
        effectiveDate: null,
        endDate: null
      }),
      t
    )
    expect(errors).toHaveLength(5)
  })

  it('stops after the first error when firstOnly is true', () => {
    const errors = validateContractCommonFields(
      makeValues({
        contractName: '',
        payer: '',
        organizationIds: [],
        effectiveDate: null,
        endDate: null
      }),
      t,
      true
    )
    expect(errors).toHaveLength(1)
    expect(errors[0].field).toBe('contractName')
  })
})

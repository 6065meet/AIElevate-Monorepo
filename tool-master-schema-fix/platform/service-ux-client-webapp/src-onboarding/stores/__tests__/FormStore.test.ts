import { beforeEach, describe, expect, it } from 'vitest'
import { FormStore } from '@/src-onboarding/stores/FormStore'
import { RootStore } from '@/src-onboarding/stores/RootStore'
import { createTestContext } from '@/src-onboarding/test/createTestContext'

type TestFormValues = {
  email: string
  code: string
}

/**
 * Covers public form value and error state helpers.
 */
describe('FormStore', () => {
  const testContext = createTestContext()

  /**
   * Restores shared test state before each test.
   */
  beforeEach(() => {
    testContext.restoreAll()
  })

  /**
   * Creates a fresh form store for one test case.
   */
  function createFormStore(): FormStore<TestFormValues> {
    const rootStore = new RootStore(testContext.createEnvironment())

    return new FormStore(rootStore, {
      email: '',
      code: ''
    })
  }

  /**
   * Verifies direct field updates and partial replacement of values.
   */
  it('gets, sets, and replaces form values', () => {
    const formStore = createFormStore()

    expect(formStore.getValue('email')).toBe('')
    expect(formStore.getValue('code')).toBe('')

    formStore.setValue('email', 'setup-admin@company.com')
    formStore.replaceValues({ code: '123456' })

    expect(formStore.getValue('email')).toBe('setup-admin@company.com')
    expect(formStore.getValue('code')).toBe('123456')
  })

  /**
   * Verifies field error helpers and aggregate error state.
   */
  it('tracks field errors and clears them', () => {
    const formStore = createFormStore()

    expect(formStore.hasErrors).toBe(false)

    formStore.setError('email', 'Email is required')

    expect(formStore.getError('email')).toBe('Email is required')
    expect(formStore.hasErrors).toBe(true)

    formStore.setErrors({ code: 'Code is required' })

    expect(formStore.getError('email')).toBeUndefined()
    expect(formStore.getError('code')).toBe('Code is required')

    formStore.clearError('code')

    expect(formStore.getError('code')).toBeUndefined()
    expect(formStore.hasErrors).toBe(false)
  })

  /**
   * Verifies reset restores initial values and removes all errors.
   */
  it('resets values and errors back to the initial state', () => {
    const formStore = createFormStore()

    formStore.setValue('email', 'setup-admin@company.com')
    formStore.setValue('code', '123456')
    formStore.setErrors({
      email: 'Email is required',
      code: 'Code is required'
    })

    formStore.reset()

    expect(formStore.getValue('email')).toBe('')
    expect(formStore.getValue('code')).toBe('')
    expect(formStore.getError('email')).toBeUndefined()
    expect(formStore.getError('code')).toBeUndefined()
    expect(formStore.hasErrors).toBe(false)
  })
})

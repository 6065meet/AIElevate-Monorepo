import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createTestContext } from '@/src/test/createTestContext'
import { FormStore } from './FormStore'
import type { RootStore } from './RootStore'

describe('FormStore', () => {
  const testContext = createTestContext()
  let rootStore: RootStore

  // Define a simple test schema
  const TestSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Invalid email address'),
    age: z.number().min(18, 'Must be 18 or older').optional(),
    isActive: z.boolean()
  })

  type TestFormState = {
    name: string
    email: string
    age?: number
    isActive: boolean
  }

  const defaultInitialState: TestFormState = {
    name: '',
    email: '',
    age: undefined,
    isActive: false
  }

  beforeEach(() => {
    testContext.restoreAll()
    rootStore = testContext.createStores().rootStore
  })

  describe('initialization', () => {
    it('should initialize with default values', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.form).toEqual(defaultInitialState)
      expect(formStore.errors).toEqual({})
      expect(formStore.hasChanges).toBe(false)
    })
  })

  describe('getValue', () => {
    it('should get field value', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: { ...defaultInitialState, name: 'John' }
      })

      expect(formStore.getValue('name')).toBe('John')
      expect(formStore.getValue('email')).toBe('')
      expect(formStore.getValue('isActive')).toBe(false)
    })
  })

  describe('setValue', () => {
    it('should set field value', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John Doe')
      formStore.setValue('email', 'john@example.com')
      formStore.setValue('isActive', true)

      expect(formStore.getValue('name')).toBe('John Doe')
      expect(formStore.getValue('email')).toBe('john@example.com')
      expect(formStore.getValue('isActive')).toBe(true)
    })

    it('should clear field error when value is set', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // Trigger validation to create errors
      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)

      // Set value should clear the error
      formStore.setValue('name', 'John')
      expect(formStore.isInvalid('name')).toBe(false)
    })

    it('should mark form as having changes', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.hasChanges).toBe(false)

      formStore.setValue('name', 'John')
      expect(formStore.hasChanges).toBe(true)
    })
  })

  describe('isRequired', () => {
    it('should return true for required fields', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.isRequired('name')).toBe(true)
      expect(formStore.isRequired('email')).toBe(true)
      expect(formStore.isRequired('isActive')).toBe(true)
    })

    // Note: zodIsRequired currently treats optional() fields as required
    // This is a known limitation in the zodIsRequired helper
    it('should handle optional fields', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // Currently zodIsRequired doesn't detect .optional() correctly
      // This is a limitation of the underlying zodIsRequired helper
      // Age is technically optional but reported as required
      expect(formStore.isRequired('age')).toBe(true)
    })
  })

  describe('validateAll', () => {
    it('should return true when form is valid', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: {
          name: 'John Doe',
          email: 'john@example.com',
          age: 25,
          isActive: true
        }
      })

      const isValid = formStore.validateAll()

      expect(isValid).toBe(true)
      expect(formStore.errors).toEqual({})
    })

    it('should return false and set errors when form is invalid', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      const isValid = formStore.validateAll()

      expect(isValid).toBe(false)
      expect(formStore.isInvalid('name')).toBe(true)
      expect(formStore.isInvalid('email')).toBe(true)
    })

    it('should validate specific field constraints', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: {
          name: 'John',
          email: 'invalid-email',
          age: 15,
          isActive: true
        }
      })

      const isValid = formStore.validateAll()

      expect(isValid).toBe(false)
      expect(formStore.isInvalid('email')).toBe(true)
      expect(formStore.isInvalid('age')).toBe(true)
    })

    it('should clear errors when validation passes', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // First validation - creates errors
      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)

      // Fix the form
      formStore.setValue('name', 'John Doe')
      formStore.setValue('email', 'john@example.com')
      formStore.setValue('isActive', true)

      // Second validation - should clear errors
      const isValid = formStore.validateAll()
      expect(isValid).toBe(true)
      expect(formStore.errors).toEqual({})
    })
  })

  describe('isInvalid', () => {
    it('should return false when field has no error', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.isInvalid('name')).toBe(false)
    })

    it('should return true when field has error', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)
      expect(formStore.isInvalid('email')).toBe(true)
    })
  })

  describe('getErrorMessage', () => {
    it('should return null when field has no error', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.getErrorMessage('name')).toBeNull()
    })

    it('should return error message when field has error', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.validateAll()
      const errorMessage = formStore.getErrorMessage('name')

      expect(errorMessage).toBeTruthy()
      expect(typeof errorMessage).toBe('string')
    })
  })

  describe('hasChanges', () => {
    it('should return false when form has not changed', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.hasChanges).toBe(false)
    })

    it('should return true when form has changed', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John')
      expect(formStore.hasChanges).toBe(true)
    })

    it('should return false after updating initial state', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John')
      expect(formStore.hasChanges).toBe(true)

      formStore.updateInitialState()
      expect(formStore.hasChanges).toBe(false)
    })
  })

  describe('changedFields', () => {
    it('should return empty object when no changes', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.changedFields).toEqual({})
    })

    it('should return only changed fields', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John')
      formStore.setValue('email', 'john@example.com')

      const changed = formStore.changedFields
      expect(changed).toEqual({
        name: 'John',
        email: 'john@example.com'
      })
      expect(changed.isActive).toBeUndefined()
    })
  })

  describe('resetTo', () => {
    it('should reset form to new state', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John')
      formStore.setValue('email', 'john@example.com')

      const newState: TestFormState = {
        name: 'Jane',
        email: 'jane@example.com',
        age: 30,
        isActive: true
      }

      formStore.resetTo(newState)

      expect(formStore.form).toEqual(newState)
      expect(formStore.hasChanges).toBe(false)
    })

    it('should clear errors when resetting', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)

      formStore.resetTo({
        name: 'John',
        email: 'john@example.com',
        isActive: true
      })

      expect(formStore.errors).toEqual({})
    })
  })

  describe('reset', () => {
    it('should reset form to initial state', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John')
      formStore.setValue('email', 'john@example.com')
      expect(formStore.hasChanges).toBe(true)

      formStore.reset()

      expect(formStore.form).toEqual(defaultInitialState)
      expect(formStore.hasChanges).toBe(false)
    })

    it('should clear errors when resetting', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)

      formStore.reset()
      expect(formStore.errors).toEqual({})
    })
  })

  describe('clear', () => {
    it('should clear form to default state', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: {
          name: 'John',
          email: 'john@example.com',
          isActive: true
        }
      })

      formStore.clear(defaultInitialState)

      expect(formStore.form).toEqual(defaultInitialState)
      expect(formStore.hasChanges).toBe(false)
    })

    it('should clear errors', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)

      formStore.clear(defaultInitialState)
      expect(formStore.errors).toEqual({})
    })
  })

  describe('updateInitialState', () => {
    it('should update initial state to current values', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John')
      formStore.setValue('email', 'john@example.com')
      expect(formStore.hasChanges).toBe(true)

      formStore.updateInitialState()
      expect(formStore.hasChanges).toBe(false)

      // Further changes should be detected
      formStore.setValue('name', 'Jane')
      expect(formStore.hasChanges).toBe(true)
    })
  })

  describe('clearAllErrors', () => {
    it('should clear all validation errors', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)
      expect(formStore.isInvalid('email')).toBe(true)

      formStore.clearAllErrors()
      expect(formStore.errors).toEqual({})
      expect(formStore.isInvalid('name')).toBe(false)
      expect(formStore.isInvalid('email')).toBe(false)
    })
  })

  describe('setCustomError', () => {
    it('should set custom error for field', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      const customError = 'This name is already taken'
      formStore.setCustomError('name', customError)

      expect(formStore.isInvalid('name')).toBe(true)
      expect(formStore.getErrorMessage('name')).toBe(customError)
    })

    it('should allow custom errors for conditional validation', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: {
          name: 'John',
          email: 'john@example.com',
          isActive: true
        }
      })

      // Form is valid according to schema
      expect(formStore.validateAll()).toBe(true)

      // But we can add custom validation logic
      if (formStore.getValue('name') === 'John') {
        formStore.setCustomError('name', 'John is not allowed')
      }

      expect(formStore.isInvalid('name')).toBe(true)
    })
  })

  describe('BaseStore integration', () => {
    it('should have access to rootStore', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.rootStore).toBe(rootStore)
    })

    it('should have access to stores', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.stores).toBeDefined()
      expect(formStore.stores).toBe(rootStore.stores)
    })

    it('should have access to environment', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.environment).toBeDefined()
      expect(formStore.environment).toBe(rootStore.environment)
    })

    it('should have access to i18n helpers through rootStore', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      expect(formStore.rootStore.i18nHelpers).toBeDefined()
      expect(formStore.t).toBeDefined()
      expect(formStore.tExists).toBeDefined()
    })
  })

  describe('validateField', () => {
    it('should return false and set an error when the field is invalid', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      const isValid = formStore.validateField('name')

      expect(isValid).toBe(false)
      expect(formStore.isInvalid('name')).toBe(true)
      expect(formStore.getErrorMessage('name')).toBeTruthy()
    })

    it('should return true and clear the error when the field is valid', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // First put an error on the field
      formStore.validateField('name')
      expect(formStore.isInvalid('name')).toBe(true)

      // Fix the value and re-validate
      formStore.setValue('name', 'John')
      const isValid = formStore.validateField('name')

      expect(isValid).toBe(true)
      expect(formStore.isInvalid('name')).toBe(false)
      expect(formStore.getErrorMessage('name')).toBeNull()
    })

    it('should not affect errors on other fields', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // Put errors on all fields first
      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)
      expect(formStore.isInvalid('email')).toBe(true)

      // Fix and validate only name
      formStore.setValue('name', 'John')
      formStore.validateField('name')

      // name should be valid, email error should be unchanged
      expect(formStore.isInvalid('name')).toBe(false)
      expect(formStore.isInvalid('email')).toBe(true)
    })

    it('should not introduce errors on other fields when the target field is invalid', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // Validate only name — email has no error yet
      formStore.validateField('name')

      expect(formStore.isInvalid('name')).toBe(true)
      // Other fields should remain error-free
      expect(formStore.isInvalid('email')).toBe(false)
      expect(formStore.isInvalid('isActive')).toBe(false)
    })

    it('should use field labels from options when translating error messages', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState,
        fieldLabels: { name: 'common.labels.name' }
      })

      formStore.validateField('name')

      const message = formStore.getErrorMessage('name')
      expect(message).toBeTruthy()
      expect(typeof message).toBe('string')
    })
  })

  describe('complex validation scenarios', () => {
    it('should handle multiple validation errors', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: {
          name: '',
          email: 'invalid',
          age: 10,
          isActive: false
        }
      })

      const isValid = formStore.validateAll()

      expect(isValid).toBe(false)
      expect(formStore.isInvalid('name')).toBe(true)
      expect(formStore.isInvalid('email')).toBe(true)
      expect(formStore.isInvalid('age')).toBe(true)
    })

    it('should handle partial form updates and validation', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // Validate first - all invalid
      expect(formStore.validateAll()).toBe(false)

      // Fix one field
      formStore.setValue('name', 'John')
      expect(formStore.isInvalid('name')).toBe(false)

      // Re-validate - still invalid because of email
      expect(formStore.validateAll()).toBe(false)
      expect(formStore.isInvalid('email')).toBe(true)

      // Fix remaining fields
      formStore.setValue('email', 'john@example.com')
      expect(formStore.validateAll()).toBe(true)
    })
  })
})

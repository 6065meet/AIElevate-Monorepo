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

  describe('getInitialValue', () => {
    it('returns the initial value even after the field is changed', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: { ...defaultInitialState, name: 'John' }
      })

      formStore.setValue('name', 'Changed')

      expect(formStore.getValue('name')).toBe('Changed')
      expect(formStore.getInitialValue('name')).toBe('John')
    })

    it('tracks the initial value across resetTo', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.resetTo({ ...defaultInitialState, name: 'Loaded' })
      formStore.setValue('name', 'Edited')

      expect(formStore.getInitialValue('name')).toBe('Loaded')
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

    it('should return false for optional fields', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      // age is z.number().min(18).optional() — should not be required
      expect(formStore.isRequired('age')).toBe(false)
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

  // ─── Transform-aware methods ────────────────────────────────────────────────
  // Schema that applies .trim() so we can verify transform-aware behaviour.
  const TrimSchema = z.object({
    host: z.string().trim().min(1, 'Host is required'),
    port: z.string().trim()
  })

  type TrimFormState = { host: string; port: string }

  describe('getParsedValues', () => {
    it('should return schema-transformed values (e.g. trimmed strings)', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: '  localhost  ', port: ' 8080 ' }
        }
      )

      const parsed = formStore.getParsedValues()

      expect(parsed.host).toBe('localhost')
      expect(parsed.port).toBe('8080')
    })

    it('should return raw form state when parsing fails', () => {
      // A schema that always fails so safeParse returns success:false
      const StrictSchema = z.object({ host: z.string().min(100) })
      type StrictState = { host: string }

      const formStore = new FormStore<typeof StrictSchema.shape, StrictState>(
        rootStore,
        {
          schema: StrictSchema,
          initialState: { host: 'short' }
        }
      )

      // Even though validation would fail, getParsedValues must not throw
      const parsed = formStore.getParsedValues()
      expect(parsed.host).toBe('short')
    })

    it('should reflect the current (mutated) form state, not the initial state', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'original', port: '80' }
        }
      )

      formStore.setValue('host', '  updated  ')

      const parsed = formStore.getParsedValues()
      expect(parsed.host).toBe('updated')
    })
  })

  describe('getParsedChangedFields', () => {
    it('should return empty object when no fields have changed', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      expect(formStore.getParsedChangedFields()).toEqual({})
    })

    it('should NOT report a field as changed when raw input differs only by whitespace from the stored value', () => {
      // Initial state is already trimmed (as it would be after a successful save)
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      // User types surrounding whitespace – same semantic value after trim
      formStore.setValue('host', '  localhost  ')

      const changed = formStore.getParsedChangedFields()
      expect(changed.host).toBeUndefined()
    })

    it('should report a field as changed when the transformed value genuinely differs', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      formStore.setValue('host', '  newhost  ')

      const changed = formStore.getParsedChangedFields()
      expect(changed.host).toBe('newhost')
      expect(changed.port).toBeUndefined()
    })

    it('should return post-transform values, making the result safe for API payloads', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      formStore.setValue('port', '  9090  ')

      const changed = formStore.getParsedChangedFields()
      // Value must be trimmed, not raw
      expect(changed.port).toBe('9090')
    })

    it('should report only the fields that actually changed', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      formStore.setValue('host', 'newhost')
      // port unchanged

      const changed = formStore.getParsedChangedFields()
      expect(Object.keys(changed)).toEqual(['host'])
    })
  })

  describe('applyTransforms', () => {
    it('should update $form to the post-transform values', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: '  localhost  ', port: ' 8080 ' }
        }
      )

      formStore.applyTransforms()

      expect(formStore.getValue('host')).toBe('localhost')
      expect(formStore.getValue('port')).toBe('8080')
    })

    it('should set hasChanges to false after applying transforms', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      formStore.setValue('host', '  localhost  ')
      // Raw values differ so hasChanges is true before applyTransforms
      expect(formStore.hasChanges).toBe(true)

      formStore.applyTransforms()

      expect(formStore.hasChanges).toBe(false)
    })

    it('should make getParsedChangedFields return empty after a successful save cycle', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      // Simulate user editing, then saving
      formStore.setValue('host', '  newhost  ')
      expect(
        Object.keys(formStore.getParsedChangedFields()).length
      ).toBeGreaterThan(0)

      // Post-save: applyTransforms normalises form + baseline
      formStore.applyTransforms()

      expect(formStore.getParsedChangedFields()).toEqual({})
    })

    it('should update the baseline so subsequent edits are diff-ed against the transformed values', () => {
      const formStore = new FormStore<typeof TrimSchema.shape, TrimFormState>(
        rootStore,
        {
          schema: TrimSchema,
          initialState: { host: 'localhost', port: '8080' }
        }
      )

      formStore.setValue('host', '  newhost  ')
      formStore.applyTransforms()

      // Now change host again relative to the new baseline
      formStore.setValue('host', 'anotherhost')
      const changed = formStore.getParsedChangedFields()
      expect(changed.host).toBe('anotherhost')
    })
  })

  describe('getSnapshot / restoreSnapshot', () => {
    it('getSnapshot should return a copy of current form values', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.setValue('name', 'John')
      const snapshot = formStore.getSnapshot()

      expect(snapshot).toEqual({ ...defaultInitialState, name: 'John' })
    })

    it('getSnapshot should return a copy (not a reference)', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      const snapshot = formStore.getSnapshot()
      formStore.setValue('name', 'John')

      // Mutating the form after snapshot should not affect the snapshot
      expect(snapshot.name).toBe('')
    })

    it('restoreSnapshot should restore form values without changing initialState', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      const snapshot = formStore.getSnapshot()
      formStore.setValue('name', 'John')
      formStore.setValue('email', 'john@example.com')
      expect(formStore.hasChanges).toBe(true)

      formStore.restoreSnapshot(snapshot)

      expect(formStore.getValue('name')).toBe('')
      expect(formStore.getValue('email')).toBe('')
      // initialState unchanged → hasChanges should still be false
      expect(formStore.hasChanges).toBe(false)
    })

    it('restoreSnapshot should not affect hasChanges tracking relative to original initialState', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: { ...defaultInitialState, name: 'Original' }
      })

      // Take snapshot of current (= initial) state, then modify
      const snapshot = formStore.getSnapshot()
      formStore.setValue('name', 'Modified')
      expect(formStore.hasChanges).toBe(true)

      // Restore brings values back to what they were at snapshot time
      formStore.restoreSnapshot(snapshot)

      // snapshot == initialState so hasChanges should now be false
      expect(formStore.hasChanges).toBe(false)
    })

    it('restoreSnapshot should clear all errors', () => {
      const formStore = new FormStore(rootStore, {
        schema: TestSchema,
        initialState: defaultInitialState
      })

      formStore.validateAll()
      expect(formStore.isInvalid('name')).toBe(true)

      formStore.restoreSnapshot(formStore.getSnapshot())
      expect(formStore.errors).toEqual({})
    })
  })

  // ─── Schema-default initialization (no initialState) ────────────────────────
  // Schema where every field carries a .default() so _buildState() can derive
  // a complete initial form state without an explicit initialState argument.
  const DefaultsSchema = z.object({
    name: z.string().default(''),
    status: z.string().default('active'),
    count: z.number().default(0),
    enabled: z.boolean().default(false)
  })

  type DefaultsFormState = {
    name: string
    status: string
    count: number
    enabled: boolean
  }

  describe('schema-default initialization (no initialState)', () => {
    it('should derive form values from schema .default() values', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, { schema: DefaultsSchema })

      expect(formStore.form).toEqual({
        name: '',
        status: 'active',
        count: 0,
        enabled: false
      })
    })

    it('should have hasChanges === false immediately after construction', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, { schema: DefaultsSchema })

      expect(formStore.hasChanges).toBe(false)
    })

    it('should detect changes relative to the schema defaults', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, { schema: DefaultsSchema })

      formStore.setValue('status', 'inactive')
      expect(formStore.hasChanges).toBe(true)
    })

    it('should reset() back to schema defaults after making changes', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, { schema: DefaultsSchema })

      formStore.setValue('name', 'Alice')
      formStore.setValue('count', 42)
      expect(formStore.hasChanges).toBe(true)

      formStore.reset()

      expect(formStore.form).toEqual({
        name: '',
        status: 'active',
        count: 0,
        enabled: false
      })
      expect(formStore.hasChanges).toBe(false)
    })

    describe('with runtimeDefaults', () => {
      it('should merge runtimeDefaults over schema defaults', () => {
        const formStore = new FormStore<
          typeof DefaultsSchema.shape,
          DefaultsFormState
        >(rootStore, {
          schema: DefaultsSchema,
          runtimeDefaults: { status: 'pending', count: 5 }
        })

        expect(formStore.form).toEqual({
          name: '',
          status: 'pending',
          count: 5,
          enabled: false
        })
      })

      it('should have hasChanges === false after construction with runtimeDefaults', () => {
        const formStore = new FormStore<
          typeof DefaultsSchema.shape,
          DefaultsFormState
        >(rootStore, {
          schema: DefaultsSchema,
          runtimeDefaults: { status: 'pending' }
        })

        expect(formStore.hasChanges).toBe(false)
      })

      it('should reset() back to schema defaults merged with runtimeDefaults', () => {
        const formStore = new FormStore<
          typeof DefaultsSchema.shape,
          DefaultsFormState
        >(rootStore, {
          schema: DefaultsSchema,
          runtimeDefaults: { status: 'pending' }
        })

        formStore.setValue('name', 'Bob')
        formStore.reset()

        // runtimeDefaults override the schema default for status
        expect(formStore.getValue('status')).toBe('pending')
        // fields not in runtimeDefaults restore to schema default
        expect(formStore.getValue('name')).toBe('')
        expect(formStore.getValue('count')).toBe(0)
        expect(formStore.hasChanges).toBe(false)
      })
    })
  })

  // ─── clear() schema-default merge behavior ──────────────────────────────────

  describe('clear() schema-default merge behavior', () => {
    it('should reset to schema defaults when called with no arguments', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, {
        schema: DefaultsSchema,
        initialState: {
          name: 'Alice',
          status: 'inactive',
          count: 99,
          enabled: true
        }
      })

      formStore.clear()

      expect(formStore.form).toEqual({
        name: '',
        status: 'active',
        count: 0,
        enabled: false
      })
    })

    it('should merge supplied overrides over schema defaults', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, {
        schema: DefaultsSchema,
        initialState: {
          name: 'Alice',
          status: 'inactive',
          count: 99,
          enabled: true
        }
      })

      formStore.clear({ status: 'pending', count: 3 })

      expect(formStore.form).toEqual({
        name: '',
        status: 'pending',
        count: 3,
        enabled: false
      })
    })

    it('should set hasChanges to false after clear()', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, {
        schema: DefaultsSchema,
        initialState: {
          name: 'Alice',
          status: 'inactive',
          count: 99,
          enabled: true
        }
      })

      formStore.clear()

      expect(formStore.hasChanges).toBe(false)
    })

    it('should clear all validation errors', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, {
        schema: DefaultsSchema,
        initialState: {
          name: 'Alice',
          status: 'inactive',
          count: 99,
          enabled: true
        }
      })

      formStore.setCustomError('name', 'already taken')
      expect(formStore.isInvalid('name')).toBe(true)

      formStore.clear()

      expect(formStore.errors).toEqual({})
    })

    it('should update initialState so subsequent reset() returns to cleared state', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, {
        schema: DefaultsSchema,
        initialState: {
          name: 'Alice',
          status: 'inactive',
          count: 99,
          enabled: true
        }
      })

      formStore.clear({ status: 'pending' })
      formStore.setValue('name', 'Bob')
      expect(formStore.hasChanges).toBe(true)

      // reset() should restore to the cleared state, not the original initialState
      formStore.reset()

      expect(formStore.form).toEqual({
        name: '',
        status: 'pending',
        count: 0,
        enabled: false
      })
      expect(formStore.hasChanges).toBe(false)
    })

    it('should work correctly when called on a schema-default-initialized store', () => {
      const formStore = new FormStore<
        typeof DefaultsSchema.shape,
        DefaultsFormState
      >(rootStore, { schema: DefaultsSchema })

      // Advance the form state
      formStore.setValue('name', 'Alice')
      formStore.setValue('status', 'inactive')

      // clear() with a partial override: name stays at schema default, status is overridden
      formStore.clear({ status: 'archived' })

      expect(formStore.form).toEqual({
        name: '',
        status: 'archived',
        count: 0,
        enabled: false
      })
      expect(formStore.hasChanges).toBe(false)
    })
  })
})

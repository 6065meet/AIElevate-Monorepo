import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  optionalTrimmed,
  requiredTrimmed
} from '../validation/zodValidationHelpers'

describe('zodValidationHelpers', () => {
  describe('requiredTrimmed', () => {
    const schema = z.object({
      name: requiredTrimmed('Name is required')
    })

    it('should reject empty strings', () => {
      const result = schema.safeParse({ name: '' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe('Name is required')
      }
    })

    it('should reject whitespace-only strings', () => {
      const result = schema.safeParse({ name: '   ' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe('Name is required')
      }
    })

    it('should reject strings with only tabs and newlines', () => {
      const result = schema.safeParse({ name: '\t\n\r' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe('Name is required')
      }
    })

    it('should accept valid strings', () => {
      const result = schema.safeParse({ name: 'John Doe' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.name).toBe('John Doe')
      }
    })

    it('should accept strings with leading/trailing whitespace', () => {
      const result = schema.safeParse({ name: '  John Doe  ' })
      expect(result.success).toBe(true)
      if (result.success) {
        // Note: requiredTrimmed only validates, doesn't transform
        expect(result.data.name).toBe('  John Doe  ')
      }
    })
  })

  describe('optionalTrimmed', () => {
    const schema = z.object({
      description: optionalTrimmed()
    })

    it('should transform empty strings to undefined', () => {
      const result = schema.safeParse({ description: '' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBeUndefined()
      }
    })

    it('should transform whitespace-only strings to undefined', () => {
      const result = schema.safeParse({ description: '   ' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBeUndefined()
      }
    })

    it('should transform tabs and newlines to undefined', () => {
      const result = schema.safeParse({ description: '\t\n\r' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBeUndefined()
      }
    })

    it('should accept undefined values', () => {
      const result = schema.safeParse({ description: undefined })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBeUndefined()
      }
    })

    it('should accept and trim valid strings', () => {
      const result = schema.safeParse({ description: '  Valid description  ' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBe('Valid description')
      }
    })

    it('should not transform strings with only internal whitespace', () => {
      const result = schema.safeParse({ description: 'Valid   description' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.description).toBe('Valid   description')
      }
    })
  })

  describe('combined usage', () => {
    const schema = z.object({
      requiredField: requiredTrimmed('Required field is required'),
      optionalField: optionalTrimmed()
    })

    it('should validate required and transform optional correctly', () => {
      const result = schema.safeParse({
        requiredField: 'John',
        optionalField: '   '
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.requiredField).toBe('John')
        expect(result.data.optionalField).toBeUndefined()
      }
    })

    it('should fail if required field is whitespace', () => {
      const result = schema.safeParse({
        requiredField: '   ',
        optionalField: 'Optional text'
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0]?.message).toBe(
          'Required field is required'
        )
      }
    })
  })
})

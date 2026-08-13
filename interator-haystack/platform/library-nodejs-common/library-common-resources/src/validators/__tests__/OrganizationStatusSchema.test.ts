import { describe, expect, it } from 'vitest'
import { OrganizationStatusSchema } from '../domains/Organization/entities'

describe('OrganizationStatusSchema', () => {
  it('should validate and transform valid enum values to lowercase', () => {
    const results = OrganizationStatusSchema.safeParse('healthy')

    expect(results.data).toBe('healthy')
    expect(results.success).toBe(true)

    const results2 = OrganizationStatusSchema.safeParse('HEALTHY')
    expect(results2.data).toBe('healthy')
    expect(results2.success).toBe(true)

    const results3 = OrganizationStatusSchema.safeParse('Healthy')
    expect(results3.data).toBe('healthy')
    expect(results3.success).toBe(true)
  })

  it('should use default value when no input is provided', () => {
    expect(OrganizationStatusSchema.parse('invalid')).toBe('unknown')
    expect(OrganizationStatusSchema.parse(undefined)).toBe('unknown')
  })

  it('should not throw for invalid enum values', () => {
    expect(() => OrganizationStatusSchema.parse('invalid')).not.toThrow()
    expect(() => OrganizationStatusSchema.parse(123)).not.toThrow()
  })
})

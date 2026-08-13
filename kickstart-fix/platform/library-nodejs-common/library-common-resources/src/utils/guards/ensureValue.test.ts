import { describe, expect, it } from 'vitest'
import { ensureValue } from './ensureValue'

describe('ensureValue', () => {
  it('should return the passed value', () => {
    expect(ensureValue('test')).toBe('test')
    expect(ensureValue(123)).toBe(123)
    expect(ensureValue(true)).toBe(true)
    expect(ensureValue([])).toEqual([])
    expect(ensureValue({})).toEqual({})
  })

  it('should validate enums', () => {
    enum EnumValues {
      A = 'A',
      B = 'B'
    }

    // @ts-expect-error
    ensureValue<EnumValues>('A')

    expect(ensureValue<EnumValues>(EnumValues.A)).toBe(EnumValues.A)
  })

  it('should validate unions', () => {
    type UnionValues = 'A' | 'B'

    // @ts-expect-error
    ensureValue<UnionValues>('C')

    expect(ensureValue<UnionValues>('A')).toBe('A')
  })

  it('should validate any other type', () => {
    type User = {
      firstName: string
      lastName: string
    }

    // @ts-expect-error
    ensureValue<User>({ age: 42 })

    expect(ensureValue<User>({ firstName: 'John', lastName: 'Doe' })).toEqual({
      firstName: 'John',
      lastName: 'Doe'
    })
  })
})

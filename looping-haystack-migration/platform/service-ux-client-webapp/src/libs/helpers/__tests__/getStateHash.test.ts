import getStateHash from '../getStateHash'

describe('getStateHash', () => {
  it('returns the same hash for identical objects', () => {
    const obj1 = { a: 1, b: 'test', c: [1, 2, 3] }
    const obj2 = { a: 1, b: 'test', c: [1, 2, 3] }
    expect(getStateHash(obj1)).toBe(getStateHash(obj2))
  })

  it('returns different hashes for different objects', () => {
    const obj1 = { a: 1 }
    const obj2 = { a: 2 }
    expect(getStateHash(obj1)).not.toBe(getStateHash(obj2))
  })

  it('handles nested objects and arrays', () => {
    const obj1 = { a: { b: [1, 2, { c: 'x' }] } }
    const obj2 = { a: { b: [1, 2, { c: 'x' }] } }
    expect(getStateHash(obj1)).toBe(getStateHash(obj2))
  })

  it('ignores functions and undefined fields', () => {
    const obj1 = { a: 1, b: undefined, c: () => 42 }
    const obj2 = { a: 1 }
    expect(getStateHash(obj1)).toBe(getStateHash(obj2))
  })

  it('serializes Date objects to ISO strings', () => {
    const date = new Date('2020-01-01T00:00:00Z')
    const obj1 = { d: date }
    const obj2 = { d: new Date('2020-01-01T00:00:00Z') }
    expect(getStateHash(obj1)).toBe(getStateHash(obj2))
  })

  it('returns a string hash', () => {
    const obj = { foo: 'bar' }
    expect(typeof getStateHash(obj)).toBe('string')
  })
})

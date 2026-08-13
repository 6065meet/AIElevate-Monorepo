import { describe, expect, it, vi } from 'vitest'
import LocalStorageStub from '@/src/test/localStorageStub'
import {
  safeGetLocalStorageItem,
  safeRemoveLocalStorageItem,
  safeSetLocalStorageItem
} from '../localStorage'

describe('localStorage helpers', () => {
  let localStorage: Storage

  beforeEach(() => {
    localStorage = new LocalStorageStub()
  })

  describe('safeSetLocalStorageItem', () => {
    it('stores string values', () => {
      const ok = safeSetLocalStorageItem(localStorage, 'foo', 'bar')
      expect(ok).toBe(true)
      expect(localStorage.getItem('foo')).toBe('bar')
    })

    it('stores number values as strings', () => {
      safeSetLocalStorageItem(localStorage, 'num', 42)
      expect(localStorage.getItem('num')).toBe('42')
    })

    it('stores boolean values as strings', () => {
      safeSetLocalStorageItem(localStorage, 'bool', true)
      expect(localStorage.getItem('bool')).toBe('true')
    })

    it('stores object values as JSON', () => {
      safeSetLocalStorageItem(localStorage, 'obj', { a: 1 })
      expect(localStorage.getItem('obj')).toBe('{"a":1}')
    })

    it('returns false when setItem throws', () => {
      const setSpy = vi
        .spyOn(localStorage, 'setItem')
        .mockImplementation(() => {
          throw new Error('quota')
        })
      const ok = safeSetLocalStorageItem(localStorage, 'k', 'v')
      expect(ok).toBe(false)
      expect(setSpy).toHaveBeenCalled()
    })
  })

  describe('safeGetLocalStorageItem', () => {
    it('returns null when key missing', () => {
      expect(safeGetLocalStorageItem(localStorage, 'missing')).toBeNull()
    })

    it('returns raw string when no options', () => {
      safeSetLocalStorageItem(localStorage, 'plain', 'value')
      expect(safeGetLocalStorageItem(localStorage, 'plain')).toBe('value')
    })

    // it('parses JSON when parseJson true', () => {
    //   safeSetLocalStorageItem(storage, 'json', { a: 2 })
    //   expect(
    //     safeGetLocalStorageItem<{ a: number }>('json', { parseJson: true })
    //   ).toEqual({ a: 2 })
    // })

    it('returns null on invalid JSON parse', () => {
      localStorage.setItem('bad', '{invalid json')
      expect(
        safeGetLocalStorageItem(localStorage, 'bad', { parseJson: true })
      ).toBeNull()
    })

    it('coerces booleans when toBoolean true', () => {
      safeSetLocalStorageItem(localStorage, 'debug1', 'true')
      safeSetLocalStorageItem(localStorage, 'debug2', '1')
      safeSetLocalStorageItem(localStorage, 'debug3', 'false')
      expect(
        safeGetLocalStorageItem(localStorage, 'debug1', { toBoolean: true })
      ).toBe(true)
      expect(
        safeGetLocalStorageItem(localStorage, 'debug2', { toBoolean: true })
      ).toBe(true)
      expect(
        safeGetLocalStorageItem(localStorage, 'debug3', { toBoolean: true })
      ).toBe(false)
    })

    it('handles localStorage.getItem throwing', () => {
      const getSpy = vi
        .spyOn(localStorage, 'getItem')
        .mockImplementation(() => {
          throw new Error('inaccessible')
        })
      expect(safeGetLocalStorageItem(localStorage, 'foo')).toBeNull()
      expect(getSpy).toHaveBeenCalled()
    })
  })

  describe('safeRemoveLocalStorageItem', () => {
    it('removes existing key', () => {
      safeSetLocalStorageItem(localStorage, 'x', 'y')
      expect(localStorage.getItem('x')).toBe('y')
      const removed = safeRemoveLocalStorageItem(localStorage, 'x')
      expect(removed).toBe(true)
      expect(localStorage.getItem('x')).toBeNull()
    })

    it('returns false when removeItem throws', () => {
      const removeSpy = vi
        .spyOn(localStorage, 'removeItem')
        .mockImplementation(() => {
          throw new Error('blocked')
        })
      const ok = safeRemoveLocalStorageItem(localStorage, 'z')
      expect(ok).toBe(false)
      expect(removeSpy).toHaveBeenCalled()
    })
  })
})

import { describe, expect, it } from 'vitest'
import { stringUtils } from './index'

describe('stringUtils', () => {
  describe('capitalize', () => {
    it('should capitalize the first letter of a lowercase string', () => {
      expect(stringUtils.capitalize('hello')).toBe('Hello')
    })

    it('should keep the first letter capitalized if already capitalized', () => {
      expect(stringUtils.capitalize('Hello')).toBe('Hello')
    })

    it('should handle single character strings', () => {
      expect(stringUtils.capitalize('a')).toBe('A')
      expect(stringUtils.capitalize('A')).toBe('A')
    })

    it('should return empty string for empty input', () => {
      expect(stringUtils.capitalize('')).toBe('')
    })

    it('should only capitalize the first letter and leave the rest unchanged', () => {
      expect(stringUtils.capitalize('hELLO')).toBe('HELLO')
      expect(stringUtils.capitalize('hello world')).toBe('Hello world')
    })

    it('should handle strings with numbers and special characters', () => {
      expect(stringUtils.capitalize('123abc')).toBe('123abc')
      expect(stringUtils.capitalize('!hello')).toBe('!hello')
    })
  })
})

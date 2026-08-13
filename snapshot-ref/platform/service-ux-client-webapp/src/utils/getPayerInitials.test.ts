import { describe, expect, it } from 'vitest'
import { getPayerInitials } from './getPayerInitials'

describe('getPayerInitials', () => {
  it('should return first letter of each word for multi-word names', () => {
    expect(getPayerInitials('Blue Cross Blue Shield')).toBe('BC')
    expect(getPayerInitials('United Healthcare')).toBe('UH')
    expect(getPayerInitials('Kaiser Permanente')).toBe('KP')
  })

  it('should return first two letters for single-word names', () => {
    expect(getPayerInitials('Aetna')).toBe('AE')
    expect(getPayerInitials('Cigna')).toBe('CI')
    expect(getPayerInitials('Humana')).toBe('HU')
  })

  it('should handle names with special characters', () => {
    expect(getPayerInitials('Blue Cross & Blue Shield')).toBe('BC')
    expect(getPayerInitials('BCBS-Illinois')).toBe('BI')
  })

  it('should return uppercase letters', () => {
    expect(getPayerInitials('blue cross')).toBe('BC')
    expect(getPayerInitials('aetna')).toBe('AE')
  })

  it('should handle single character names', () => {
    expect(getPayerInitials('A')).toBe('A')
  })

  it('should return ?? for empty or invalid input', () => {
    expect(getPayerInitials('')).toBe('??')
    expect(getPayerInitials('   ')).toBe('??')
    expect(getPayerInitials('!!!')).toBe('??')
  })

  it('should handle names with extra spaces', () => {
    expect(getPayerInitials('Blue  Cross   Blue    Shield')).toBe('BC')
    expect(getPayerInitials('  Aetna  ')).toBe('AE')
  })
})

import {
  asPlaceHolder,
  convertErrorToTranslationKey,
  hyphenatedToCamelCase
} from '../strings'

describe('strings utilities', () => {
  describe('convertErrorToTranslationKey', () => {
    it('should convert basic error strings to translation keys', () => {
      expect(convertErrorToTranslationKey('User not found')).toBe(
        'user_not_found'
      )
      expect(convertErrorToTranslationKey('Invalid credentials')).toBe(
        'invalid_credentials'
      )
      expect(convertErrorToTranslationKey('IP address blocked')).toBe(
        'ip_address_blocked'
      )
    })

    it('should handle special characters and punctuation', () => {
      expect(convertErrorToTranslationKey('IP address blocked!')).toBe(
        'ip_address_blocked'
      )
      expect(convertErrorToTranslationKey('User not found.')).toBe(
        'user_not_found'
      )
      expect(convertErrorToTranslationKey('Error: something went wrong')).toBe(
        'error_something_went_wrong'
      )
      expect(convertErrorToTranslationKey('Failed to connect (timeout)')).toBe(
        'failed_to_connect_timeout'
      )
    })

    it('should handle multiple consecutive spaces and special characters', () => {
      expect(convertErrorToTranslationKey('Multiple   spaces    here')).toBe(
        'multiple_spaces_here'
      )
      expect(convertErrorToTranslationKey('Special!!@@##chars')).toBe(
        'special_chars'
      )
      expect(convertErrorToTranslationKey('Mixed-case_and-symbols!')).toBe(
        'mixed_case_and_symbols'
      )
    })

    it('should handle edge cases', () => {
      expect(convertErrorToTranslationKey('')).toBe('__empty')
      expect(convertErrorToTranslationKey('   ')).toBe('')
      expect(convertErrorToTranslationKey('!!!')).toBe('')
      expect(convertErrorToTranslationKey('123')).toBe('123')
      expect(convertErrorToTranslationKey('abc123')).toBe('abc123')
    })

    it('should handle leading and trailing special characters', () => {
      expect(convertErrorToTranslationKey('  !!! Error message !!! ')).toBe(
        'error_message'
      )
      expect(convertErrorToTranslationKey('___start_and_end___')).toBe(
        'start_and_end'
      )
      expect(convertErrorToTranslationKey('...dotted...')).toBe('dotted')
    })

    it('should handle non-string inputs gracefully', () => {
      expect(convertErrorToTranslationKey(null as any)).toBe('__empty')
      expect(convertErrorToTranslationKey(undefined as any)).toBe('__empty')
      expect(convertErrorToTranslationKey(123 as any)).toBe('__empty')
    })

    it('should preserve alphanumeric characters and handle case conversion', () => {
      expect(convertErrorToTranslationKey('CamelCase ERROR')).toBe(
        'camelcase_error'
      )
      expect(convertErrorToTranslationKey('MixedCASE123error')).toBe(
        'mixedcase123error'
      )
    })

    it('should handle real-world error messages', () => {
      expect(
        convertErrorToTranslationKey('Authentication failed: Invalid token')
      ).toBe('authentication_failed_invalid_token')
      expect(convertErrorToTranslationKey('Network timeout (5000ms)')).toBe(
        'network_timeout_5000ms'
      )
      expect(
        convertErrorToTranslationKey('Validation error: Email is required')
      ).toBe('validation_error_email_is_required')
    })
  })

  describe('hyphenatedToCamelCase', () => {
    it('should convert hyphenated strings to camelCase', () => {
      expect(hyphenatedToCamelCase('hyphenated-string')).toBe(
        'hyphenatedString'
      )
      expect(hyphenatedToCamelCase('multi-word-example')).toBe(
        'multiWordExample'
      )
    })
  })

  describe('asPlaceHolder', () => {
    it('should append asterisks to placeholder text', () => {
      expect(asPlaceHolder('placeholder')).toBe('placeholder***')
      expect(asPlaceHolder(['multiple', 'words'])).toBe('multiple words***')
    })
  })
})

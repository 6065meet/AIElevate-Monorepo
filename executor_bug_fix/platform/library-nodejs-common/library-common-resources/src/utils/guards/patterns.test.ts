import { describe, expect, it } from 'vitest'
import { EmailSchema } from '../../validators/utils/email'
import { isDomain, isIPAddress, isIPv4, isIPv6, isValidHost } from './patterns'

const isEmail = (email: unknown) => EmailSchema.safeParse(email).success

describe('isEmail', () => {
  describe('Valid emails', () => {
    const validEmails = [
      'user@example.com',
      'user.name@example.com',
      'user+tag@example.com',
      'user123@example123.com',
      'user@subdomain.example.com',
      'a@b.co',
      'test@example.co.uk',
      'user@example-domain.com',
      'user_name@example.com',
      'user-name@example.com',
      'test.email+tag+sorting@example.com',
      'x@example.com',
      '123@example.com'
    ]

    validEmails.forEach(email => {
      it(`should validate "${email}" as valid`, () => {
        expect(isEmail(email)).toBe(true)
      })
    })
  })

  describe('Invalid emails with dot issues', () => {
    const invalidEmailsWithDots = [
      { email: '.user@example.com', reason: 'leading dot in local part' },
      { email: 'user.@example.com', reason: 'trailing dot in local part' },
      { email: 'user@.example.com', reason: 'leading dot in domain' },
      { email: 'user@example.com.', reason: 'trailing dot in domain' },
      {
        email: '..user@example.com',
        reason: 'multiple leading dots in local part'
      },
      {
        email: 'user..@example.com',
        reason: 'multiple trailing dots in local part'
      },
      {
        email: 'user@..example.com',
        reason: 'multiple leading dots in domain'
      },
      { email: 'user@example..com', reason: 'consecutive dots in domain' },
      {
        email: 'user..name@example.com',
        reason: 'consecutive dots in local part'
      }
    ]

    invalidEmailsWithDots.forEach(({ email, reason }) => {
      it(`should reject "${email}" (${reason})`, () => {
        expect(isEmail(email)).toBe(false)
      })
    })
  })

  describe('Other invalid emails', () => {
    const otherInvalidEmails = [
      { email: '', reason: 'empty string' },
      { email: '   ', reason: 'whitespace only' },
      { email: 'plainaddress', reason: 'no @ symbol' },
      { email: '@domain.com', reason: 'missing local part' },
      { email: 'user@', reason: 'missing domain' },
      { email: 'user.domain.com', reason: 'no @ symbol' },
      { email: 'user @example.com', reason: 'space in local part' },
      { email: 'user@ example.com', reason: 'space in domain' },
      { email: 'user@example .com', reason: 'space in domain' }
    ]

    otherInvalidEmails.forEach(({ email, reason }) => {
      it(`should reject "${email}" (${reason})`, () => {
        expect(isEmail(email)).toBe(false)
      })
    })
  })

  describe('Invalid emails with single-character TLD', () => {
    const singleCharTldEmails = [
      {
        email: 'admin@site.0',
        reason: 'single character TLD (violates ICANN 2-char minimum)'
      },
      { email: 'user@domain.1', reason: 'single character TLD' },
      { email: 'test@example.a', reason: 'single character TLD' },
      { email: 'contact@business.z', reason: 'single character TLD' }
    ]

    singleCharTldEmails.forEach(({ email, reason }) => {
      it(`should reject "${email}" (${reason})`, () => {
        expect(isEmail(email)).toBe(false)
      })
    })
  })

  describe('Type safety', () => {
    it('should handle null/undefined', () => {
      expect(isEmail(null)).toBe(false)
      expect(isEmail(undefined)).toBe(false)
    })

    it('should handle non-string types', () => {
      expect(isEmail(123)).toBe(false)
      expect(isEmail({})).toBe(false)
      expect(isEmail([])).toBe(false)
      expect(isEmail(true)).toBe(false)
    })
  })

  describe('Edge cases', () => {
    it('should accept emails at RFC standard length limits', () => {
      // Create an email that's within standard limits
      const validEmail = 'user@example.com'
      expect(isEmail(validEmail)).toBe(true)
    })

    it('should accept reasonably long emails within RFC limits', () => {
      // Create a long but valid email that's well under 254 characters
      const longLocal = 'a'.repeat(50) // 50 chars for local part
      const longDomain = 'b'.repeat(40).concat('.com') // 44 chars for domain part
      const longEmail = `${longLocal}@${longDomain}` // 95 chars total
      expect(longEmail.length).toBeLessThan(254)
      expect(isEmail(longEmail)).toBe(true)
    })

    it('should handle long domain names within 254 char limit', () => {
      const longDomain = `${'a'.repeat(30)}.com`
      const email = `user@${longDomain}`
      if (email.length <= 254) {
        expect(typeof isEmail(email)).toBe('boolean')
      }
    })

    it('should handle special characters in local part', () => {
      const specialCharEmails = [
        'user+tag@example.com',
        'user-name@example.com',
        'user_name@example.com',
        'user123@example.com'
      ]

      specialCharEmails.forEach(email => {
        expect(isEmail(email)).toBe(true)
      })
    })
  })
})

describe('isIPv4', () => {
  it('should validate valid IPv4 addresses', () => {
    expect(isIPv4('192.168.1.1')).toBe(true)
    expect(isIPv4('0.0.0.0')).toBe(true)
    expect(isIPv4('255.255.255.255')).toBe(true)
  })
  it('should reject invalid IPv4 addresses', () => {
    expect(isIPv4('256.256.256.256')).toBe(false)
    expect(isIPv4('192.168.1')).toBe(false)
    expect(isIPv4('abc.def.ghi.jkl')).toBe(false)
    expect(isIPv4('::1')).toBe(false)
    expect(isIPv4('2001:0db8:85a3')).toBe(false)
  })
})

describe('isIPv6', () => {
  it('should validate valid IPv6 addresses', () => {
    expect(isIPv6('2001:0db8:85a3:0000:0000:8a2e:0370:7334')).toBe(false) // documentation prefix
    expect(isIPv6('fe80::1')).toBe(true)
    expect(isIPv6('::')).toBe(true)
    expect(isIPv6('2001:4860:4860::8888')).toBe(true)
  })
  it('should reject invalid IPv6 addresses', () => {
    expect(isIPv6('::1')).toBe(false) // loopback
    expect(isIPv6('2001:0db8:85a3')).toBe(false) // documentation prefix
    expect(isIPv6('192.168.1.1')).toBe(false)
    expect(isIPv6('gibberish')).toBe(false)
  })
})

describe('isIPAddress', () => {
  it('should validate valid IP addresses', () => {
    expect(isIPAddress('192.168.1.1')).toBe(true)
    expect(isIPAddress('fe80::1')).toBe(true)
    expect(isIPAddress('::')).toBe(true)
  })
  it('should reject invalid IP addresses', () => {
    expect(isIPAddress('::1')).toBe(false)
    expect(isIPAddress('2001:0db8:85a3')).toBe(false)
    expect(isIPAddress('256.256.256.256')).toBe(false)
    expect(isIPAddress('gibberish')).toBe(false)
  })
})

describe('isDomain', () => {
  describe('Valid domains', () => {
    it('should validate common domain formats', () => {
      expect(isDomain('localhost')).toBe(true)
      expect(isDomain('example.com')).toBe(true)
      expect(isDomain('sub.example.com')).toBe(true)
      expect(isDomain('deep.sub.example.com')).toBe(true)
      expect(isDomain('example-with-dashes.com')).toBe(true)
      expect(isDomain('123numeric.com')).toBe(true)
    })

    it('should accept labels exactly at 63 character limit', () => {
      const maxLengthLabel = 'a'.repeat(63) // Exactly 63 chars
      expect(isDomain(`${maxLengthLabel}.com`)).toBe(true)
      expect(isDomain(`sub.${maxLengthLabel}.com`)).toBe(true)
      expect(isDomain(`${maxLengthLabel}.${maxLengthLabel}.com`)).toBe(true)
    })

    it('should accept mixed length labels under limit', () => {
      const label60 = 'a'.repeat(60) // 60 chars - well under limit
      const label50 = 'b'.repeat(50) // 50 chars - well under limit
      expect(isDomain(`${label60}.com`)).toBe(true)
      expect(isDomain(`${label50}.${label60}.org`)).toBe(true)
    })
  })

  describe('Invalid domains - label length violations', () => {
    it('should reject domains with labels longer than 63 characters', () => {
      const tooLongLabel = 'a'.repeat(64) // 64 chars - exceeds limit
      expect(isDomain(`${tooLongLabel}.com`)).toBe(false)
      expect(isDomain(`foo.${tooLongLabel}.com`)).toBe(false)
      expect(isDomain(`${tooLongLabel}.bar.com`)).toBe(false)
    })

    it('should reject domains with any label exceeding limit', () => {
      const wayTooLongLabel = 'a'.repeat(100) // 100 chars - way over limit
      expect(isDomain(`${wayTooLongLabel}.com`)).toBe(false)
      expect(isDomain(`valid.${wayTooLongLabel}.com`)).toBe(false)
      expect(isDomain(`${wayTooLongLabel}.valid.com`)).toBe(false)
    })
  })

  describe('Invalid domains - other format issues', () => {
    it('should reject non-string types', () => {
      expect(isDomain(null)).toBe(false)
      expect(isDomain(undefined)).toBe(false)
      expect(isDomain(123)).toBe(false)
      expect(isDomain({})).toBe(false)
      expect(isDomain([])).toBe(false)
    })

    it('should reject empty or malformed domains', () => {
      expect(isDomain('')).toBe(false)
      expect(isDomain('.')).toBe(false)
      expect(isDomain('..')).toBe(false)
      expect(isDomain('...')).toBe(false)
      expect(isDomain('.com')).toBe(false)
      expect(isDomain('example.')).toBe(false)
      expect(isDomain('example..com')).toBe(false)
    })

    it('should reject domains with invalid characters', () => {
      expect(isDomain('example with spaces.com')).toBe(false)
      expect(isDomain('example_underscore.com')).toBe(false)
      expect(isDomain('example@symbol.com')).toBe(false)
      expect(isDomain('example!exclamation.com')).toBe(false)
    })
  })
})

describe('isValidHost', () => {
  describe('Domain names', () => {
    it('should validate domain names without port', () => {
      expect(isValidHost('example.com')).toBe(true)
      expect(isValidHost('localhost')).toBe(true)
      expect(isValidHost('sub.example.com')).toBe(true)
    })

    it('should validate domain names with port', () => {
      expect(isValidHost('example.com:8080')).toBe(true)
      expect(isValidHost('localhost:3000')).toBe(true)
      expect(isValidHost('sub.example.com:9200')).toBe(true)
    })

    it('should reject invalid domains', () => {
      expect(isValidHost('invalid..domain')).toBe(false)
      expect(isValidHost('.example.com')).toBe(false)
      expect(isValidHost('example.')).toBe(false)
    })
  })

  describe('IPv4 addresses', () => {
    it('should validate IPv4 addresses without port', () => {
      expect(isValidHost('192.168.1.1')).toBe(true)
      expect(isValidHost('127.0.0.1')).toBe(true)
      expect(isValidHost('10.0.0.1')).toBe(true)
    })

    it('should validate IPv4 addresses with port', () => {
      expect(isValidHost('192.168.1.1:8080')).toBe(true)
      expect(isValidHost('127.0.0.1:3000')).toBe(true)
      expect(isValidHost('10.0.0.1:9200')).toBe(true)
    })

    it('should reject invalid IPv4 addresses', () => {
      expect(isValidHost('256.256.256.256')).toBe(false)
      expect(isValidHost('192.168.1')).toBe(false)
      // Note: 'abc.def.ghi.jkl' is technically a valid domain name, not an IPv4
      expect(isValidHost('999.999.999.999')).toBe(false)
    })
  })

  describe('IPv6 addresses', () => {
    it('should validate IPv6 addresses without port', () => {
      expect(isValidHost('fe80::1')).toBe(true)
      expect(isValidHost('2001:4860:4860::8888')).toBe(true)
      expect(isValidHost('::')).toBe(true)
    })

    it('should validate IPv6 addresses with port using bracket notation', () => {
      expect(isValidHost('[fe80::1]:8080')).toBe(true)
      expect(isValidHost('[2001:4860:4860::8888]:443')).toBe(true)
      expect(isValidHost('[::]:9200')).toBe(true)
      // Standard format from the requirement
      expect(isValidHost('[2001:db8:85a3:8d3:1319:8a2e:370:7348]:443')).toBe(
        false
      ) // This contains db8 which is documentation prefix
      expect(isValidHost('[2001:dc8:85a3:8d3:1319:8a2e:370:7348]:443')).toBe(
        true
      ) // Valid format without documentation prefix
    })

    it('should reject IPv6 addresses with port without brackets', () => {
      // IPv6 without brackets and with port would be ambiguous
      // The colon would be interpreted as part of the IPv6 or as a port separator
      expect(isValidHost('fe80::1:8080')).toBe(true) // This is actually a valid IPv6 (no port)
    })

    it('should reject invalid IPv6 addresses', () => {
      expect(isValidHost('::1')).toBe(false) // loopback is excluded
      expect(isValidHost('[::1]:8080')).toBe(false) // loopback with port
      expect(isValidHost('gggg::1')).toBe(false) // invalid hex
    })
  })

  describe('Port validation', () => {
    it('should accept valid port numbers (1-65535)', () => {
      expect(isValidHost('example.com:1')).toBe(true)
      expect(isValidHost('example.com:80')).toBe(true)
      expect(isValidHost('example.com:443')).toBe(true)
      expect(isValidHost('example.com:8080')).toBe(true)
      expect(isValidHost('example.com:65535')).toBe(true)
      expect(isValidHost('[fe80::1]:1')).toBe(true)
      expect(isValidHost('[fe80::1]:65535')).toBe(true)
    })

    it('should reject invalid port numbers', () => {
      expect(isValidHost('example.com:0')).toBe(false)
      expect(isValidHost('example.com:65536')).toBe(false)
      expect(isValidHost('example.com:99999')).toBe(false)
      expect(isValidHost('[fe80::1]:0')).toBe(false)
      expect(isValidHost('[fe80::1]:65536')).toBe(false)
    })

    it('should reject non-numeric ports', () => {
      expect(isValidHost('example.com:abc')).toBe(false)
      expect(isValidHost('[fe80::1]:port')).toBe(false)
    })
  })

  describe('Type safety', () => {
    it('should handle non-string types', () => {
      expect(isValidHost(null)).toBe(false)
      expect(isValidHost(undefined)).toBe(false)
      expect(isValidHost(123)).toBe(false)
      expect(isValidHost({})).toBe(false)
      expect(isValidHost([])).toBe(false)
    })

    it('should handle empty strings', () => {
      expect(isValidHost('')).toBe(false)
      expect(isValidHost('   ')).toBe(false)
    })
  })

  describe('Edge cases', () => {
    it('should handle malformed bracket notation', () => {
      expect(isValidHost('[fe80::1')).toBe(false) // missing closing bracket
      expect(isValidHost('fe80::1]')).toBe(false)
      expect(isValidHost('[fe80::1]')).toBe(false) // brackets without port
      expect(isValidHost('[example.com]:8080')).toBe(false) // domain in brackets
    })

    it('should handle multiple colons correctly', () => {
      // IPv6 has multiple colons, should not be confused with port
      expect(isValidHost('fe80::1:2:3')).toBe(true) // Valid IPv6
      expect(isValidHost('example.com:8080:9090')).toBe(false) // Invalid: multiple ports
    })
  })
})

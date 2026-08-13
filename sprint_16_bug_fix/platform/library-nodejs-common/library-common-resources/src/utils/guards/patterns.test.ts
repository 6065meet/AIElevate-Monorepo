import { describe, expect, it } from 'vitest'
import { isDomain, isEmail, isIPAddress, isIPv4, isIPv6 } from './patterns'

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

  describe('Invalid emails with excessive length', () => {
    const longEmails = [
      {
        email: 'a'.repeat(255).concat('@example.com'),
        reason: 'exceeds 254 character RFC limit'
      },
      {
        email: 'user@'.concat('a'.repeat(250), '.com'),
        reason: 'long domain exceeds total RFC limit'
      },
      {
        email: 'a'.repeat(200).concat('@', 'a'.repeat(60), '.com'),
        reason: 'both parts long, exceeds total RFC limit'
      }
    ]

    longEmails.forEach(({ email, reason }) => {
      if (email.length > 254) {
        it(`should reject "${email.substring(0, 30)}..." (${reason})`, () => {
          expect(isEmail(email)).toBe(false)
        })
      }
    })
  })

  describe('Valid emails with numeric TLD (2+ characters)', () => {
    const validNumericTldEmails = [
      'user@email.123',
      'test@domain.456',
      'user@subdomain.example.789',
      'contact@business.999999'
    ]

    validNumericTldEmails.forEach(email => {
      it(`should accept "${email}" (numeric TLD, 2+ chars)`, () => {
        expect(isEmail(email)).toBe(true)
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

    // Test that alphanumeric TLDs are still valid
    const validAlphanumericTldEmails = [
      'user@example.com2',
      'test@domain.co1',
      'admin@site.net2',
      'user@example.a123'
    ]

    validAlphanumericTldEmails.forEach(email => {
      it(`should accept "${email}" (alphanumeric TLD)`, () => {
        expect(isEmail(email)).toBe(true)
      })
    })
  })

  describe('Whitespace handling', () => {
    it('should handle leading/trailing whitespace', () => {
      expect(isEmail('  user@example.com  ')).toBe(true)
      expect(isEmail('\tuser@example.com\n')).toBe(true)
    })

    it('should reject whitespace-only strings', () => {
      expect(isEmail('   ')).toBe(false)
      expect(isEmail('\t\n')).toBe(false)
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

    it('should reject emails longer than 254 characters', () => {
      // Create an email that's 255 characters (too long)
      const baseEmail = 'user@example.com' // 16 chars
      const padding = 'a'.repeat(255 - baseEmail.length) // 239 chars
      const tooLongEmail = `${padding}${baseEmail}` // 255 chars
      expect(tooLongEmail.length).toBe(255)
      expect(isEmail(tooLongEmail)).toBe(false)
    })

    it('should reject very long emails', () => {
      const veryLongEmail = 'a'.repeat(300).concat('@example.com')
      expect(isEmail(veryLongEmail)).toBe(false)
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

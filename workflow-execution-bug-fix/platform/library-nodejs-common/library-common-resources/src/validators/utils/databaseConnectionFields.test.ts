import { describe, expect, it } from 'vitest'
import {
  ElasticPasswordSchema,
  ElasticUsernameSchema,
  HostSchema
} from './databaseConnectionFields'

describe('HostSchema', () => {
  describe('Valid hosts', () => {
    it('should validate domains', () => {
      expect(HostSchema.safeParse('example.com').success).toBe(true)
      expect(HostSchema.safeParse('localhost').success).toBe(true)
      expect(HostSchema.safeParse('sub.example.com').success).toBe(true)
    })

    it('should validate domains with port', () => {
      expect(HostSchema.safeParse('example.com:8080').success).toBe(true)
      expect(HostSchema.safeParse('localhost:3000').success).toBe(true)
    })

    it('should validate IPv4 addresses', () => {
      expect(HostSchema.safeParse('192.168.1.1').success).toBe(true)
      expect(HostSchema.safeParse('127.0.0.1').success).toBe(true)
    })

    it('should validate IPv4 addresses with port', () => {
      expect(HostSchema.safeParse('192.168.1.1:8080').success).toBe(true)
      expect(HostSchema.safeParse('127.0.0.1:9200').success).toBe(true)
    })

    it('should validate IPv6 addresses', () => {
      expect(HostSchema.safeParse('fe80::1').success).toBe(true)
      expect(HostSchema.safeParse('2001:4860:4860::8888').success).toBe(true)
    })

    it('should validate IPv6 addresses with port using bracket notation', () => {
      expect(HostSchema.safeParse('[fe80::1]:8080').success).toBe(true)
      expect(HostSchema.safeParse('[2001:4860:4860::8888]:443').success).toBe(
        true
      )
    })
  })

  describe('Invalid hosts', () => {
    it('should reject empty string', () => {
      const result = HostSchema.safeParse('')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('required')
      }
    })

    it('should reject invalid domains', () => {
      expect(HostSchema.safeParse('invalid..domain').success).toBe(false)
      expect(HostSchema.safeParse('.example.com').success).toBe(false)
    })

    it('should reject invalid IPv4', () => {
      expect(HostSchema.safeParse('256.256.256.256').success).toBe(false)
      expect(HostSchema.safeParse('192.168.1').success).toBe(false)
    })

    it('should reject invalid port numbers', () => {
      expect(HostSchema.safeParse('example.com:0').success).toBe(false)
      expect(HostSchema.safeParse('example.com:65536').success).toBe(false)
    })
  })
})

describe('ElasticUsernameSchema', () => {
  describe('Valid Elasticsearch usernames', () => {
    it('should validate simple usernames', () => {
      expect(ElasticUsernameSchema.safeParse('elastic').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('admin').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('user').success).toBe(true)
    })

    it('should validate usernames starting with numbers', () => {
      expect(ElasticUsernameSchema.safeParse('123admin').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('0user').success).toBe(true)
    })

    it('should validate usernames with underscores', () => {
      expect(ElasticUsernameSchema.safeParse('user_name').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('_admin').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('a_b_c').success).toBe(true)
    })

    it('should validate usernames with hyphens', () => {
      expect(ElasticUsernameSchema.safeParse('admin-user').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('user-123').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('-admin').success).toBe(true)
    })

    it('should validate usernames with dots', () => {
      expect(ElasticUsernameSchema.safeParse('user.name').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('admin.user.123').success).toBe(
        true
      )
      expect(ElasticUsernameSchema.safeParse('.elastic').success).toBe(true)
    })

    it('should validate mixed format usernames', () => {
      expect(ElasticUsernameSchema.safeParse('user-name_123.abc').success).toBe(
        true
      )
      expect(ElasticUsernameSchema.safeParse('elastic_1').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('admin-123.user').success).toBe(
        true
      )
    })

    it('should validate mixed case usernames', () => {
      expect(ElasticUsernameSchema.safeParse('AdminUser').success).toBe(true)
      expect(ElasticUsernameSchema.safeParse('UserName123').success).toBe(true)
    })
  })

  describe('Invalid Elasticsearch usernames', () => {
    it('should reject empty string', () => {
      const result = ElasticUsernameSchema.safeParse('')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('required')
      }
    })

    it('should reject usernames with special characters', () => {
      expect(ElasticUsernameSchema.safeParse('admin@user').success).toBe(false)
      expect(ElasticUsernameSchema.safeParse('user#123').success).toBe(false)
      expect(ElasticUsernameSchema.safeParse('user$name').success).toBe(false)
      expect(ElasticUsernameSchema.safeParse('admin%user').success).toBe(false)
      expect(ElasticUsernameSchema.safeParse('user&name').success).toBe(false)
      expect(ElasticUsernameSchema.safeParse('user*name').success).toBe(false)
    })

    it('should reject usernames with spaces', () => {
      const result = ElasticUsernameSchema.safeParse('admin user')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain(
          'can only contain letters, numbers, underscores, hyphens, and dots'
        )
      }
    })

    it('should reject usernames with parentheses or brackets', () => {
      expect(ElasticUsernameSchema.safeParse('user(name)').success).toBe(false)
      expect(ElasticUsernameSchema.safeParse('user[name]').success).toBe(false)
      expect(ElasticUsernameSchema.safeParse('user{name}').success).toBe(false)
    })
  })
})

describe('ElasticPasswordSchema', () => {
  describe('Valid passwords', () => {
    it('should validate passwords with minimum 1 character', () => {
      expect(ElasticPasswordSchema.safeParse('a').success).toBe(true)
      expect(ElasticPasswordSchema.safeParse('1').success).toBe(true)
      expect(ElasticPasswordSchema.safeParse('a1').success).toBe(true)
    })

    it('should validate longer passwords', () => {
      expect(ElasticPasswordSchema.safeParse('password123').success).toBe(true)
      expect(
        ElasticPasswordSchema.safeParse('VerySecurePassword!123').success
      ).toBe(true)
    })

    it('should validate passwords with special characters', () => {
      expect(ElasticPasswordSchema.safeParse('p@ss!').success).toBe(true)
      expect(ElasticPasswordSchema.safeParse('pa$$w0rd').success).toBe(true)
    })

    it('should validate passwords with spaces', () => {
      expect(ElasticPasswordSchema.safeParse('my password').success).toBe(true)
      expect(ElasticPasswordSchema.safeParse('   ').success).toBe(true)
    })
  })

  describe('Invalid passwords', () => {
    it('should reject empty string', () => {
      const result = ElasticPasswordSchema.safeParse('')
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('at least 1')
      }
    })
  })
})

describe('Schema composition', () => {
  it('should work in composed schemas with ElasticUsernameSchema', () => {
    const ElasticConnectionSchema = z.object({
      host: HostSchema,
      username: ElasticUsernameSchema,
      password: ElasticPasswordSchema
    })

    const validData = {
      host: 'example.com:9200',
      username: 'admin-user.123',
      password: 'secret123'
    }

    expect(ElasticConnectionSchema.safeParse(validData).success).toBe(true)

    const invalidData = {
      host: 'invalid..domain',
      username: 'admin@user',
      password: ''
    }

    const result = ElasticConnectionSchema.safeParse(invalidData)
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.length).toBe(3)
    }
  })
})

// Import z for the composition test
import z from 'zod'

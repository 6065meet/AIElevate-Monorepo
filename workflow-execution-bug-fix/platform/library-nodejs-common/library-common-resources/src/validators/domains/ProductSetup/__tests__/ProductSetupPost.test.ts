import { describe, expect, it } from 'vitest'
import {
  ProductSetupGatewayRequestSchema,
  ProductSetupRequestSchema
} from '../ProductSetupPost'

describe('ProductSetupRequestSchema', () => {
  describe('host validation', () => {
    it('should accept valid domain', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept valid domain with port', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com:9200',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept valid IPv4', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: '192.168.1.1',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept valid IPv4 with port', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: '192.168.1.1:9200',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept valid IPv6', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'fe80::1',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept valid IPv6 with port', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: '[fe80::1]:9200',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept localhost', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'localhost',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept localhost with port', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'localhost:9200',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid domain', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'invalid..domain',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('valid domain')
      }
    })

    it('should reject invalid port number', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com:99999',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(false)
    })

    it('should reject empty host', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: '',
        username: 'admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('required')
      }
    })
  })

  describe('username validation', () => {
    it('should accept valid username starting with letter', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'admin123',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept username with underscores', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'user_name_123',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept username starting with number (Elasticsearch allows this)', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: '123admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept username starting with underscore (Elasticsearch allows this)', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: '_admin',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept username with hyphens (Elasticsearch allows this)', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'admin-user',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should reject username with special characters like @', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'admin@user',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain(
          'can only contain letters, numbers, underscores, hyphens, and dots'
        )
      }
    })

    it('should reject empty username', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: '',
        password: '12345',
        certificate: 'cert'
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain('required')
      }
    })
  })

  describe('password validation', () => {
    it('should accept password with 3 characters', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'admin',
        password: '123',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should accept password with more than 3 characters', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'admin',
        password: 'mySecurePassword123!',
        certificate: 'cert'
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty password', () => {
      const result = ProductSetupRequestSchema.safeParse({
        host: 'example.com',
        username: 'admin',
        password: '',
        certificate: 'cert'
      })
      expect(result.success).toBe(false)
    })
  })
})

describe('ProductSetupGatewayRequestSchema', () => {
  describe('config validation', () => {
    it('should validate gateway request with valid config', () => {
      const result = ProductSetupGatewayRequestSchema.safeParse({
        config: {
          host: 'example.com:9200',
          basic_user: 'admin',
          basic_pass: '12345',
          ca_certs: 'cert',
          verify_certs: true,
          request_timeout: 30000
        },
        admin_email: 'admin@example.com'
      })
      expect(result.success).toBe(true)
    })

    it('should validate gateway request with null admin_email', () => {
      const result = ProductSetupGatewayRequestSchema.safeParse({
        config: {
          host: 'localhost:9200',
          basic_user: 'elastic',
          basic_pass: 'password',
          ca_certs: '',
          verify_certs: false,
          request_timeout: 60000
        },
        admin_email: null
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid basic_user in config (special characters not allowed)', () => {
      const result = ProductSetupGatewayRequestSchema.safeParse({
        config: {
          host: 'example.com',
          basic_user: 'user@domain',
          basic_pass: '12345',
          ca_certs: 'cert',
          verify_certs: true,
          request_timeout: 30000
        },
        admin_email: 'admin@example.com'
      })
      expect(result.success).toBe(false)
    })

    it('should reject invalid host in config', () => {
      const result = ProductSetupGatewayRequestSchema.safeParse({
        config: {
          host: 'not..valid',
          basic_user: 'admin',
          basic_pass: '12345',
          ca_certs: 'cert',
          verify_certs: true,
          request_timeout: 30000
        },
        admin_email: 'admin@example.com'
      })
      expect(result.success).toBe(false)
    })
  })
})

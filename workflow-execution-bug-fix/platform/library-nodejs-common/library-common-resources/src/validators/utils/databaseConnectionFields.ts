import z from 'zod'
import { isValidHost } from '../../utils/guards/patterns'

/**
 * Database connection field validation schemas
 *
 * These schemas are specifically designed for database connection credentials
 * (e.g., Elasticsearch, PostgreSQL, etc.) and should not be confused with
 * application-level user authentication fields which may have different requirements.
 *
 * @module databaseConnectionFields
 *
 * @example
 * import { HostSchema, ElasticUsernameSchema, ElasticPasswordSchema } from '@ailevate/library-common-resources/validators/utils/databaseConnectionFields'
 *
 * // Use in your database connection schemas
 * const DatabaseConnectionSchema = z.object({
 *   host: HostSchema,
 *   username: ElasticUsernameSchema,
 *   password: ElasticPasswordSchema,
 *   port: z.number().optional()
 * })
 *
 * // Validate database connection data
 * const result = DatabaseConnectionSchema.safeParse({
 *   host: 'example.com:9200',
 *   username: 'elastic_admin',
 *   password: 'secret123'
 * })
 */

/**
 * Zod schema for validating database host fields (domain, IPv4, or IPv6, optionally with port)
 *
 * Supported formats:
 * - Domain: example.com, example.com:8080
 * - IPv4: 192.168.1.1, 192.168.1.1:8080
 * - IPv6: fe80::1, [fe80::1]:8080
 *
 * @example
 * const schema = z.object({ host: HostSchema })
 */
export const HostSchema = z
  .string()
  .min(1, 'Host is required')
  .refine(isValidHost, {
    message:
      'Host must be a valid domain, IPv4, or IPv6 address, optionally with a port (e.g., example.com:9200 or [::1]:9200)'
  })

/**
 * Zod schema for validating Elasticsearch username fields
 *
 * Rules for Elasticsearch usernames:
 * - Minimum 1 character
 * - Can contain letters (a-z, A-Z), numbers (0-9), underscores (_), hyphens (-), and dots (.)
 * - Must not be empty
 *
 * Note: Elasticsearch usernames are more flexible than generic database usernames.
 * They can start with any allowed character and support additional special characters.
 *
 * @example
 * const schema = z.object({ username: ElasticUsernameSchema })
 */
export const ElasticUsernameSchema = z
  .string()
  .min(1, 'Username is required')
  .regex(/^[a-zA-Z0-9_.-]+$/, {
    message:
      'Username can only contain letters, numbers, underscores, hyphens, and dots'
  })

/**
 * Zod schema for validating elastic database password fields
 *
 * Rules for elastic database passwords:
 * - Minimum 1 characters
 *
 * Note: This is a minimal validation for elastic database connection passwords.
 * Application user passwords may require stronger validation (length, complexity, etc.).
 *
 * @example
 * const schema = z.object({ password: ElasticPasswordSchema })
 */
export const ElasticPasswordSchema = z
  .string()
  .min(1, 'Password must be at least 1 character')

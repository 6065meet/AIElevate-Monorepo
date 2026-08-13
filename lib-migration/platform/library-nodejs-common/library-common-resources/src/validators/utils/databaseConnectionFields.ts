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
 * Zod schema for validating database host fields
 *
 * Rules for database hosts:
 * - Minimum 1 character
 *
 * Note: This is a minimal validation for elastic database connection hosts.
 *
 * @example
 * const schema = z.object({ host: HostSchema })
 */
export const HostSchema = z
  .string()
  .min(1, 'Host is required')

/**
 * Zod schema for validating Elasticsearch username fields
 *
 * Rules for Elasticsearch usernames:
 * - Minimum 1 character
 *
 * Note: This is a minimal validation for elastic database connection usernames.
 *
 * @example
 * const schema = z.object({ username: ElasticUsernameSchema })
 */
export const ElasticUsernameSchema = z
  .string()
  .min(1, 'Username is required')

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

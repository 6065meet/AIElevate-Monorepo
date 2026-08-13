/**
 * Logger type for shared services.
 *
 * This re-exports the Pino Logger type from @ailevate/library-front-logging
 * to provide a consistent logger interface across all services that use
 * library-common-resources.
 *
 * Services using this library should inject their logger (created via
 * LoggerFactory from @ailevate/library-front-logging) into services
 * that require logging capabilities.
 */
export type { Logger } from '@ailevate/library-front-logging'

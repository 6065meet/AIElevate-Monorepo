import type { Config } from '@/src/environment/config'

/**
 * LaunchDarkly context interface
 */
export interface LaunchDarklyContext {
  kind: 'customer'
  key: string
  name: string
  environment: string
  customer: string
}

/**
 * Creates a LaunchDarkly context object from environment configuration
 *
 * @param config - Application configuration containing customer information
 * @returns LaunchDarkly context object or undefined if customer info is not available
 */
export function createLaunchDarklyContext(
  config: Config
): LaunchDarklyContext | undefined {
  const tenantName = config.AILEVATE_CUSTOMER_NAME
  const tenantEnv = config.AILEVATE_CUSTOMER_ENVIRONMENT

  // If both values are the default 'unknown', don't create a context
  if (tenantName === 'unknown' && tenantEnv === 'unknown') {
    return undefined
  }

  // Create context with proper fallbacks
  const customerName = tenantName || 'unknown'
  const environment = tenantEnv || 'unknown'

  const tenantId = `${customerName}-${environment}`
  const tenantDisplayName = `${customerName} (${environment})`

  return {
    kind: 'customer',
    key: tenantId,
    name: tenantDisplayName,
    environment,
    customer: customerName
  }
}

import type { FeatureFlagDomain } from '@/library-common-resources/validators/domains/FeatureFlag'
import { Endpoint } from '@/src/types/endpoints'
import RestServiceBase from './RestServiceBase'

/**
 * REST service for feature flags-related API operations
 */
export default class FeatureFlagsRestService extends RestServiceBase {
  /**
   * Retrieves feature flags from the API without sending analytic events.
   */
  async getFeatureFlags(): Promise<FeatureFlagDomain.FeatureFlags> {
    return await this._getJSON(Endpoint.FEATURE_FLAGS)
  }

  /**
   * Retrieve the value of a specific feature flag and send analytic event
   * for tracking usage.
   */
  async getFeatureFlagValue<K extends FeatureFlagDomain.FeatureFlagKey>(
    featureFlagKey: K
  ): Promise<{
    featureFlagKey: K
    value: FeatureFlagDomain.FeatureFlagValueType
  }> {
    return await this._getJSON(Endpoint.FEATURE_FLAG_VALUE, { featureFlagKey })
  }
}

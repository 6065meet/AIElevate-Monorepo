import type { InferZodSchemas } from '../../utils/zod'
import {
  FeatureFlagKeySchema,
  FeatureFlagLooseRecordSchema,
  FeatureFlagsSchema,
  FeatureFlagValueSchema
} from './entities'
import {
  FeatureFlagGetRequestSchema,
  FeatureFlagGetResponseSchema,
  FeatureFlagsGetResponseSchema
} from './FeatureFlagGet'

export const featureFlagDomainValidators = {
  /** Get */

  FeatureFlagsGetResponseSchema,

  FeatureFlagGetRequestSchema,
  FeatureFlagGetResponseSchema,

  /** Entities */

  FeatureFlagLooseRecordSchema,
  FeatureFlagsSchema,
  FeatureFlagKeySchema,
  FeatureFlagValueSchema
}

export namespace FeatureFlagDomain {
  export const validators = featureFlagDomainValidators

  type Validators = InferZodSchemas<typeof featureFlagDomainValidators>

  export type FeatureFlagsGetResponseSchema =
    Validators['FeatureFlagsGetResponseSchema']

  export type FeatureFlagGetRequest = Validators['FeatureFlagGetRequestSchema']
  export type FeatureFlagGetResponse =
    Validators['FeatureFlagGetResponseSchema']

  export type FeatureFlagLooseRecord =
    Validators['FeatureFlagLooseRecordSchema']
  export type FeatureFlags = Validators['FeatureFlagsSchema']
  export type FeatureFlagKey = Validators['FeatureFlagKeySchema']
  export type FeatureFlagValue = Validators['FeatureFlagValueSchema']
}

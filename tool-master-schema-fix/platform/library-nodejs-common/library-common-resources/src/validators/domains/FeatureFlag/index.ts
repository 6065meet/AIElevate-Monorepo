import type { InferZodSchemas } from '../../utils/zod'
import {
  FeatureFlagKeySchema,
  FeatureFlagLooseMapSchema,
  FeatureFlagLooseRecordSchema,
  FeatureFlagsSchema,
  FeatureFlagValueSchema,
  FeatureFlagValueTypeSchema,
  VersionFlagSchema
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

  FeatureFlagValueTypeSchema,
  FeatureFlagLooseRecordSchema,
  FeatureFlagLooseMapSchema,
  FeatureFlagsSchema,
  FeatureFlagKeySchema,
  FeatureFlagValueSchema,
  VersionFlagSchema
}

export namespace FeatureFlagDomain {
  export const validators = featureFlagDomainValidators

  type Validators = InferZodSchemas<typeof featureFlagDomainValidators>

  export type FeatureFlagsGetResponseSchema =
    Validators['FeatureFlagsGetResponseSchema']

  export type FeatureFlagGetRequest = Validators['FeatureFlagGetRequestSchema']
  export type FeatureFlagGetResponse =
    Validators['FeatureFlagGetResponseSchema']

  export type FeatureFlagValueType = Validators['FeatureFlagValueTypeSchema']
  export type FeatureFlagLooseMap = Validators['FeatureFlagLooseMapSchema']
  export type FeatureFlagLooseRecord =
    Validators['FeatureFlagLooseRecordSchema']
  export type FeatureFlags = Validators['FeatureFlagsSchema']
  export type FeatureFlagKey = Validators['FeatureFlagKeySchema']
  export type FeatureFlagValue = Validators['FeatureFlagValueSchema']
  export type VersionFlag = Validators['VersionFlagSchema']
}

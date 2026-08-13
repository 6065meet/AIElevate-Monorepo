import { z } from 'zod'
import {
  FeatureFlagKeySchema,
  FeatureFlagLooseRecordSchema,
  FeatureFlagValueSchema
} from './entities'

export const FeatureFlagsGetResponseSchema = FeatureFlagLooseRecordSchema

export const FeatureFlagGetRequestSchema = z.object({
  featureFlagKey: FeatureFlagKeySchema
})

export const FeatureFlagGetResponseSchema = FeatureFlagValueSchema

/**
 * Generated Zod validator for master_schema/x-field-discovery-vocabulary.schema.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const xFieldDiscoveryVocabularySchema = z
  .object({
    'x-discovery': z.any().optional(),
    'x-collection': z.any().optional()
  })
  .describe(
    'Validation schema for custom master schema metadata: x-discovery and x-collection.'
  )

/**
 * Generated Zod validator for connections/entities/elasticsearch_api_key.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const elasticsearchApiKey = z
  .object({
    id: z
      .union([
        z.string().describe('Optional API key id.'),
        z.null().describe('Optional API key id.')
      ])
      .describe('Optional API key id.')
      .optional(),
    api_key: z.string().describe('API key value.')
  })
  .describe(
    'Elasticsearch API key represented as an optional id plus key value.'
  )

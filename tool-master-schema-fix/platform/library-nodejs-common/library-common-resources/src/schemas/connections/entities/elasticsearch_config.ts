/**
 * Generated Zod validator for connections/entities/elasticsearch_config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { elasticsearchApiKey } from './elasticsearch_api_key'

export const elasticsearchConfig = z
  .object({
    type: z
      .literal('elasticsearch')
      .describe('Elasticsearch config discriminator.')
      .default('elasticsearch'),
    hosts: z
      .union([
        z
          .array(z.string())
          .describe('List of HTTP or HTTPS Elasticsearch endpoints.'),
        z.null().describe('List of HTTP or HTTPS Elasticsearch endpoints.')
      ])
      .describe('List of HTTP or HTTPS Elasticsearch endpoints.')
      .optional(),
    cloud_id: z
      .union([
        z.string().describe('Elastic Cloud cloud_id alternative to hosts.'),
        z.null().describe('Elastic Cloud cloud_id alternative to hosts.')
      ])
      .describe('Elastic Cloud cloud_id alternative to hosts.')
      .optional(),
    user: z
      .union([
        z.string().describe('Basic auth username.'),
        z.null().describe('Basic auth username.')
      ])
      .describe('Basic auth username.')
      .optional(),
    password: z
      .union([
        z.string().describe('Basic auth password.'),
        z.null().describe('Basic auth password.')
      ])
      .describe('Basic auth password.')
      .optional(),
    api_key: z
      .union([
        z.string().describe('Elasticsearch API key as a single token.'),
        z.null().describe('Elasticsearch API key as a single token.')
      ])
      .describe('Elasticsearch API key as a single token.')
      .optional(),
    api_key_pair: z
      .union([elasticsearchApiKey, z.null()])
      .describe('Optional API key id and key pair.')
      .optional(),
    verify_certs: z
      .union([
        z.boolean().describe('Whether TLS certificates should be verified.'),
        z.null().describe('Whether TLS certificates should be verified.')
      ])
      .describe('Whether TLS certificates should be verified.')
      .default(true),
    ca_certs: z
      .union([
        z.string().describe('Optional path to a CA bundle.'),
        z.null().describe('Optional path to a CA bundle.')
      ])
      .describe('Optional path to a CA bundle.')
      .optional(),
    request_timeout: z
      .union([
        z.number().int().describe('Request timeout in seconds.'),
        z.null().describe('Request timeout in seconds.')
      ])
      .describe('Request timeout in seconds.')
      .default(30),
    default_index: z
      .union([
        z.string().describe('Optional default index.'),
        z.null().describe('Optional default index.')
      ])
      .describe('Optional default index.')
      .optional()
  })
  .describe(
    'Configuration parameters for an Elasticsearch or OpenSearch connection.'
  )

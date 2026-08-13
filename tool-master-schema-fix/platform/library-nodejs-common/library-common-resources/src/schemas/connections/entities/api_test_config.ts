/**
 * Generated Zod validator for connections/entities/api_test_config.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { apiResponseAssertion } from './api_response_assertion'

export const apiTestConfig = z
  .object({
    method: z
      .enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])
      .describe('HTTP method for the test probe.')
      .default('GET'),
    path: z.string().describe('Path appended to the API base URL.').default(''),
    query: z
      .union([
        z
          .object({})
          .catchall(z.any())
          .describe('Optional query parameters for the test probe.'),
        z.null().describe('Optional query parameters for the test probe.')
      ])
      .describe('Optional query parameters for the test probe.')
      .optional(),
    headers: z
      .union([
        z
          .object({})
          .catchall(z.any())
          .describe('Optional headers for the test probe.'),
        z.null().describe('Optional headers for the test probe.')
      ])
      .describe('Optional headers for the test probe.')
      .optional(),
    body: z
      .union([
        z
          .object({})
          .catchall(z.any())
          .describe('Optional JSON request body for the test probe.'),
        z
          .array(z.any())
          .describe('Optional JSON request body for the test probe.'),
        z.string().describe('Optional JSON request body for the test probe.'),
        z.null().describe('Optional JSON request body for the test probe.')
      ])
      .describe('Optional JSON request body for the test probe.')
      .optional(),
    timeout_seconds: z
      .number()
      .gt(0)
      .describe('Timeout for the test probe in seconds.')
      .default(10),
    expected_statuses: z
      .array(z.number().int().gte(100).lte(599))
      .min(1)
      .describe('HTTP statuses considered successful.')
      .default([200, 201, 202, 204]),
    assertions: z
      .union([
        z
          .array(apiResponseAssertion)
          .describe('Optional JSON response assertions.'),
        z.null().describe('Optional JSON response assertions.')
      ])
      .describe('Optional JSON response assertions.')
      .optional()
  })
  .describe('Optional custom API connection test probe configuration.')

/**
 * Generated Zod validator for connections/entities/api_response_assertion.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const apiResponseAssertion = z
  .object({
    path: z.string().min(1).describe('Dot-path into the JSON response.'),
    operator: z
      .enum(['exists', 'equals', 'not_empty'])
      .describe('Assertion operator.'),
    value: z.any().describe('Expected value for equals assertions.').optional()
  })
  .describe('Simple assertion against a JSON response body.')

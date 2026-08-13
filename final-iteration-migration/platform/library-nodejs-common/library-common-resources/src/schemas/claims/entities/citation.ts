/**
 * Generated Zod validator for claims/entities/citation.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const citation = z
  .object({
    id: z.string().describe('Unique identifier of the citation or source.'),
    type: z
      .string()
      .describe('Citation type/category (e.g., guideline, policy).'),
    value: z
      .string()
      .describe('Citation value or identifier specific to the source domain.')
      .optional(),
    code: z
      .string()
      .describe('Code or short reference for the citation.')
      .optional(),
    description: z
      .string()
      .describe('Human-readable description of the citation.')
      .optional(),
    page: z
      .union([
        z
          .number()
          .int()
          .describe('Page number in the referenced material (if applicable).'),
        z
          .null()
          .describe('Page number in the referenced material (if applicable).')
      ])
      .describe('Page number in the referenced material (if applicable).')
      .optional(),
    link: z
      .string()
      .url()
      .describe('URL to the referenced material (if available).')
      .optional()
  })
  .describe('Reference metadata for guidelines, policies, or source documents.')

/**
 * Generated Zod validator for claims/entities/diagnosis.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const diagnosis = z
  .object({
    value: z
      .union([
        z
          .string()
          .describe(
            'Diagnosis code value in the specified system (e.g., ICD-10-CM); null if absent or removed.'
          ),
        z
          .null()
          .describe(
            'Diagnosis code value in the specified system (e.g., ICD-10-CM); null if absent or removed.'
          )
      ])
      .describe(
        'Diagnosis code value in the specified system (e.g., ICD-10-CM); null if absent or removed.'
      )
      .optional(),
    type: z
      .string()
      .describe('Coding system for the diagnosis (e.g., ICD-10-CM).'),
    description: z
      .string()
      .describe('Human-readable description of the diagnosis.')
      .optional(),
    citation: z
      .object({
        id: z
          .string()
          .describe('Identifier of the supporting citation or source.')
      })
      .describe('Reference to supporting guidance or source material.')
      .optional()
  })
  .describe(
    'Diagnosis coding details (e.g., ICD-10-CM) associated with a claim or service.'
  )

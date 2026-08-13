/**
 * Generated Zod validator for claims/entities/encounter.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const encounter = z
  .object({
    id: z.string().describe('Encounter/visit identifier in the source system.'),
    checkin: z
      .string()
      .datetime({ offset: true })
      .describe('Encounter check-in timestamp (ISO 8601).')
      .optional(),
    checkout: z
      .string()
      .datetime({ offset: true })
      .describe('Encounter check-out/discharge timestamp (ISO 8601).')
      .optional()
  })
  .describe('Encounter or visit details linked to a claim or service line.')

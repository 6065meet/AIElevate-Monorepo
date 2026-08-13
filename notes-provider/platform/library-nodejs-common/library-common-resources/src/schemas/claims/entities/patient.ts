/**
 * Generated Zod validator for claims/entities/patient.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const patient = z
  .object({
    id: z
      .string()
      .describe('Unique patient identifier from the source system.'),
    firstname: z.string().describe('Patient given name.'),
    middlename: z.string().describe('Patient middle name(s).').optional(),
    lastname: z.string().describe('Patient family name.'),
    birthdate: z
      .string()
      .date()
      .describe('Patient date of birth (YYYY-MM-DD).')
      .optional(),
    address: z.string().describe('Patient street address.').optional(),
    city: z.string().describe('Patient city.').optional(),
    country: z.string().describe('Patient country or region.').optional(),
    sex: z
      .enum(['M', 'F', 'O'])
      .describe('Administrative sex: M (male), F (female), O (other/unknown).')
      .optional()
  })
  .describe('Patient demographic information used on claims and service lines.')

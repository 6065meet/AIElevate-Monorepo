/**
 * Generated Zod validator for master_schema/entities/loop2000b/patient.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const patient = z
  .object({
    address: z.string().describe('Patient address').optional(),
    city: z.string().describe('Patient city').optional(),
    country: z.string().describe('Patient country').optional(),
    dateOfBirth: z.string().describe('Patient date of birth').optional(),
    firstName: z.string().describe('Patient first name').optional(),
    id: z.string().describe('Patient identifier').optional(),
    lastName: z.string().describe('Patient last name').optional(),
    middleInitial: z.string().describe('Patient middle initial').optional(),
    sex: z.string().describe('Patient sex').optional(),
    state: z.string().describe('Patient state').optional(),
    zip: z.string().describe('Patient ZIP code').optional()
  })
  .describe('Patient demographic information')

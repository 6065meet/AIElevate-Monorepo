/**
 * Generated Zod validator for master_schema/entities/patient_encounter.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const patientEncounter = z
  .object({
    checkin_datetime: z.string().describe('Check-in date/time').optional(),
    checkout_datetime: z.string().describe('Check-out date/time').optional(),
    enc_nbr: z.number().int().describe('Encounter number').optional(),
    person_id: z.string().describe('Person identifier').optional(),
    practice_id: z.string().describe('Practice identifier').optional()
  })
  .describe('Patient encounter details from EHR')

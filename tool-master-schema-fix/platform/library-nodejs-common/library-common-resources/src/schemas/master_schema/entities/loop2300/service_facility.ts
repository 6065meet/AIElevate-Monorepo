/**
 * Generated Zod validator for master_schema/entities/loop2300/service_facility.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const serviceFacility = z
  .object({
    address: z.string().describe('Facility address').optional(),
    city: z.string().describe('Facility city').optional(),
    id: z.string().describe('Facility identifier').optional(),
    name: z.string().describe('Facility name').optional(),
    state: z.string().describe('Facility state').optional(),
    zip: z.string().describe('Facility ZIP code').optional()
  })
  .describe('Service facility location information')

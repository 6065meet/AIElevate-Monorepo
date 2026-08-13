/**
 * Generated Zod validator for master_schema/entities/loop2300.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { provider } from './loop2300/provider'
import { serviceFacility } from './loop2300/service_facility'

export const loop2300 = z
  .object({
    claimAmount: z.number().optional(),
    claimIdentifier: z.string().optional(),
    claimNote: z.array(z.string()).optional(),
    diagnosisCodes: z.array(z.string()).optional(),
    placeOfService: z.string().optional(),
    primaryDiagnosisCode: z.string().optional(),
    secondaryTaxonomyCode: z.string().optional(),
    taxonomyCode: z.string().optional(),
    referringProvider: provider.optional(),
    renderingProvider: provider.optional(),
    serviceFacility: serviceFacility.optional()
  })
  .describe('Loop2300')

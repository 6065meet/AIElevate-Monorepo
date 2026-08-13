/**
 * Generated Zod validator for master_schema/entities/service_line.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { remittance } from './service_line/remittance'
import { submission } from './service_line/submission'

export const serviceLine = z
  .object({
    submission: submission.optional(),
    remittance: remittance.optional()
  })
  .describe('Complete service line with submission and remittance data')

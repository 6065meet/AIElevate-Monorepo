/**
 * Generated Zod validator for master_schema/entities/service_line/rarc.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const rarc = z
  .object({
    code: z.string().describe('RARC code').optional(),
    description: z.string().describe('RARC description').optional()
  })
  .describe('Remittance Advice Remark Code')

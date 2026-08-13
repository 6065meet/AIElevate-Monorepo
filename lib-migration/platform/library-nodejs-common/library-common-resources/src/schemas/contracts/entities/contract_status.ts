/**
 * Generated Zod validator for contracts/entities/contract_status.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'

export const contractStatus = z
  .enum(['active', 'draft', 'expired', 'inactive'])
  .describe('Contract status enumeration')

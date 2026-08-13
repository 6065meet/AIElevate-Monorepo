/**
 * Generated Zod validator for contracts/contract.json
 * This file is auto-generated, do not edit manually.
 */

import { z } from 'zod'
import { contractStatus } from './entities/contract_status'

export const contract = z
  .object({
    contract: z
      .object({
        id: z.string().describe('Unique identifier for the contract.'),
        contractName: z.string().describe('Name of the contract.'),
        payer: z.string().describe('Payer associated with the contract.'),
        organization: z
          .string()
          .describe('Organization associated with the contract.'),
        effectiveDate: z
          .string()
          .date()
          .describe('Effective date of the contract.'),
        endDate: z.string().date().describe('End date of the contract.'),
        status: contractStatus,
        createdAt: z
          .string()
          .datetime({ offset: true })
          .describe('Timestamp when the contract was created.')
          .optional()
      })
      .optional()
  })
  .describe('Contract Object')

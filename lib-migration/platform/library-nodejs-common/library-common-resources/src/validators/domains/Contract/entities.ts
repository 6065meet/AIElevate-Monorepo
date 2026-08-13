import { z } from 'zod'
import { ISODateTimeString } from '../../utils/dates'

/**
 * Contract status enum - will be replaced by generated schema after build
 * For now, defining inline until schemas are generated
 */
export const ContractStatusEnumSchema = z.enum([
  'active',
  'draft',
  'expired',
  'inactive'
])

/**
 * Contract entity schema
 * This will be replaced by generated schema from contract.json after running build
 */
export const ContractSchema = z.object({
  id: z.string(),
  contractName: z.string(),
  payer: z.string(),
  organization: z.string(),
  effectiveDate: ISODateTimeString,
  endDate: ISODateTimeString,
  status: ContractStatusEnumSchema,
  createdAt: ISODateTimeString.optional()
})

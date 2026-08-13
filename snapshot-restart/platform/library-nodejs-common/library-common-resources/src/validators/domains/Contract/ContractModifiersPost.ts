import { ContractModifierSchema } from './entities/modifiers'

/**
 * POST request schema for creating a new modifier
 * Omits 'id' since it's auto-generated
 */
export const ContractModifierPostRequestSchema = ContractModifierSchema.omit({
  id: true
})

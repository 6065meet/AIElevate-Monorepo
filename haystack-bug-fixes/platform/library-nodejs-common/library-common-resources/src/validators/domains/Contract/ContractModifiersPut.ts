import { ContractModifierSchema } from './entities/modifiers'

/**
 * PUT request schema for updating a modifier
 * Omits 'id' and makes all fields optional (partial update)
 */
export const ContractModifierPutRequestSchema = ContractModifierSchema.omit({
  id: true
}).partial()

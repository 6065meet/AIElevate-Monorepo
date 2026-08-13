import { Schemas } from '../../../../schemas'

export const ContractModifierSchema =
  Schemas.validators.contractModifier.extend({
    payer_modifier_description:
      Schemas.validators.contractModifier.shape.modifier_description.nullish()
  })

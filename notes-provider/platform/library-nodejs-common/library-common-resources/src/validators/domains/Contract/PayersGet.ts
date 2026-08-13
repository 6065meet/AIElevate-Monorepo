import { z } from 'zod'
import { createOffsetPaginationListParamsSchema } from '../Common/entities/listParams'
import { createListParamsSearchResultsOutputSchema } from '../Common/entities/listParams/results'
import { PayerSchema } from './entities/payers'

const FilterFieldsEnumSchema = z.enum(['payer_name.keyword'])

const SortFieldsEnumSchema = z.enum(['payer_name.keyword'])

export const PayersGetListParamsSchema = createOffsetPaginationListParamsSchema(
  {
    FilterFieldsEnumSchema,
    SortFieldsEnumSchema
  }
)

export const PayersGetResponseSchema =
  createListParamsSearchResultsOutputSchema({
    DataItemSchema: PayerSchema,
    FilterFieldsEnumSchema,
    SortFieldsEnumSchema
  })

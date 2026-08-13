import type { z } from 'zod'
import type { InferZodSchemas } from '../../utils/zod'
import type { TransactionNodeOperation as TransactionNodeOperationType } from './entities'
import {
  RelationalDataFilterOperatorSchema,
  RelationalDataFilterSchema,
  RelationalDataIdentifierSchema,
  RelationalDataOrderSchema,
  RelationalDataRecordSchema,
  TransactionNodeOperationSchema
} from './entities'
import {
  BulkCreateRequestSchema,
  BulkDeleteRequestSchema,
  BulkUpdateRequestSchema,
  CreateRowRequestSchema,
  TableQueryRequestSchema,
  TransactionRequestSchema,
  UpdateRowRequestSchema,
  UpsertRowRequestSchema
} from './RelationalDataRequest'
import {
  BulkOperationResponseSchema,
  PaginatedTableResponseSchema,
  RelationalDataStatusResponseSchema,
  RowResponseSchema,
  TransactionResponseSchema
} from './RelationalDataResponse'

export const relationalDataDomainValidators = {
  RelationalDataRecordSchema,
  RelationalDataIdentifierSchema,
  RelationalDataFilterOperatorSchema,
  RelationalDataFilterSchema,
  RelationalDataOrderSchema,
  TransactionNodeOperationSchema,
  TableQueryRequestSchema,
  CreateRowRequestSchema,
  UpdateRowRequestSchema,
  UpsertRowRequestSchema,
  BulkCreateRequestSchema,
  BulkUpdateRequestSchema,
  BulkDeleteRequestSchema,
  TransactionRequestSchema,
  RowResponseSchema,
  PaginatedTableResponseSchema,
  BulkOperationResponseSchema,
  TransactionResponseSchema,
  RelationalDataStatusResponseSchema
}

export namespace RelationalDataDomain {
  export const validators = relationalDataDomainValidators

  type Validators = InferZodSchemas<typeof relationalDataDomainValidators>

  export type RelationalDataRecord = Validators['RelationalDataRecordSchema']
  export type RelationalDataIdentifier =
    Validators['RelationalDataIdentifierSchema']
  export type RelationalDataFilterOperator =
    Validators['RelationalDataFilterOperatorSchema']
  export type RelationalDataFilter = Validators['RelationalDataFilterSchema']
  export type RelationalDataOrder = z.input<typeof RelationalDataOrderSchema>
  export type TransactionNodeOperation = TransactionNodeOperationType

  export type TableQueryRequest = z.input<typeof TableQueryRequestSchema>
  export type CreateRowRequest = Validators['CreateRowRequestSchema']
  export type UpdateRowRequest = Validators['UpdateRowRequestSchema']
  export type UpsertRowRequest = Validators['UpsertRowRequestSchema']
  export type BulkCreateRequest = Validators['BulkCreateRequestSchema']
  export type BulkUpdateRequest = Validators['BulkUpdateRequestSchema']
  export type BulkDeleteRequest = Validators['BulkDeleteRequestSchema']
  export type TransactionRequest = z.input<typeof TransactionRequestSchema>

  // Row payloads stay untyped (RelationalDataRecord) on the way out of the
  // gateway. Callers that know the shape of a table should parse the rows with
  // their own schema at the call site — e.g.
  //   const rows = MyRowSchema.array().parse(page.items)
  // which keeps the narrowing honest instead of asserting it.
  export type RowResponse = Validators['RowResponseSchema']
  export type PaginatedTableResponse =
    Validators['PaginatedTableResponseSchema']
  export type BulkOperationResponse = Validators['BulkOperationResponseSchema']
  export type TransactionResponse = Validators['TransactionResponseSchema']
  export type RelationalDataStatusResponse =
    Validators['RelationalDataStatusResponseSchema']
}

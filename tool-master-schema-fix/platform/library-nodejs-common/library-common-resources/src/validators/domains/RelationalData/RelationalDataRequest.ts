import { z } from 'zod'
import {
  RelationalDataFilterSchema,
  RelationalDataIdentifierSchema,
  RelationalDataOrderSchema,
  RelationalDataRecordSchema,
  TransactionNodeOperationSchema
} from './entities'

export const TableQueryRequestSchema = z.object({
  filters: z.array(RelationalDataFilterSchema).default([]),
  joins: z.array(z.string().min(1)).default([]),
  order_by: z.array(RelationalDataOrderSchema).default([]),
  page: z.number().int().min(1).default(1),
  page_size: z.number().int().min(1).max(1000).default(50),
  select: z.array(z.string().min(1)).nullable().optional()
})

export const CreateRowRequestSchema = z.object({
  data: RelationalDataRecordSchema
})

export const UpdateRowRequestSchema = z.object({
  data: RelationalDataRecordSchema
})

export const UpsertRowRequestSchema = z.object({
  id: RelationalDataIdentifierSchema,
  data: RelationalDataRecordSchema
})

export const BulkCreateRequestSchema = z.object({
  rows: z.array(RelationalDataRecordSchema)
})

export const BulkUpdateRequestSchema = z.object({
  rows: z.array(
    z.object({
      id: RelationalDataIdentifierSchema,
      data: RelationalDataRecordSchema
    })
  )
})

export const BulkDeleteRequestSchema = z.object({
  ids: z.array(RelationalDataIdentifierSchema)
})

export const TransactionRequestSchema = z.object({
  operations: z.array(TransactionNodeOperationSchema)
})

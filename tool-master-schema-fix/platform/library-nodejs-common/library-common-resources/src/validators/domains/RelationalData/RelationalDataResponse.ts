import { z } from 'zod'
import {
  RelationalDataIdentifierSchema,
  RelationalDataRecordSchema
} from './entities'

export const RowResponseSchema = z.object({
  id: RelationalDataIdentifierSchema,
  table: z.string().min(1),
  data: RelationalDataRecordSchema
})

export const PaginatedTableResponseSchema = z.object({
  items: z.array(RelationalDataRecordSchema),
  total: z.number().int().min(0),
  page: z.number().int().min(1),
  page_size: z.number().int().min(1),
  total_pages: z.number().int().min(0)
})

export const BulkOperationResponseSchema = z.object({
  rows_created: z.number().int().min(0).default(0),
  rows_updated: z.number().int().min(0).default(0),
  rows_deleted: z.number().int().min(0).default(0),
  ids: z.array(RelationalDataIdentifierSchema).default([])
})

export const TransactionResponseSchema = z.object({
  operations_applied: z.number().int().min(0),
  rows: z.array(RowResponseSchema)
})

export const RelationalDataStatusResponseSchema = z.object({
  // Not a literal: the upstream reports its own deployment name here, so
  // pinning it would turn an upstream rename into a parse failure.
  service: z.string().min(1),
  status: z.enum(['ready', 'initializing']),
  bootstrap: z.object({
    completed: z.boolean(),
    status: z.string().nullable().optional(),
    error: z.unknown().nullable().optional()
  }),
  database: z.object({
    connected: z.boolean()
  })
})

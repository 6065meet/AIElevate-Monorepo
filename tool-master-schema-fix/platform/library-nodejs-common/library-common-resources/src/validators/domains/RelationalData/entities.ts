import { z } from 'zod'

export const RelationalDataRecordSchema = z.record(z.string(), z.unknown())

export const RelationalDataIdentifierSchema = z.string().min(1)

export const RelationalDataFilterOperatorSchema = z.enum([
  'eq',
  'ne',
  'gt',
  'gte',
  'lt',
  'lte',
  'contains',
  'in'
])

export const RelationalDataFilterSchema = z.object({
  field: z.string().min(1),
  operator: RelationalDataFilterOperatorSchema,
  value: z.unknown()
})

export const RelationalDataOrderSchema = z.object({
  field: z.string().min(1),
  direction: z.enum(['asc', 'desc']).default('asc')
})

export interface TransactionNodeOperation {
  operation: 'create' | 'update' | 'delete' | 'upsert'
  table: string
  id?: string | null
  data?: Record<string, unknown> | null
  relationship?: string | null
  children?: TransactionNodeOperation[]
}

export const TransactionNodeOperationSchema: z.ZodType<TransactionNodeOperation> =
  z.lazy(() =>
    z
      .object({
        operation: z.enum(['create', 'update', 'delete', 'upsert']),
        table: z.string().min(1),
        id: RelationalDataIdentifierSchema.nullable().optional(),
        data: RelationalDataRecordSchema.nullable().optional(),
        relationship: z.string().min(1).nullable().optional(),
        children: z.array(TransactionNodeOperationSchema).default([])
      })
      .superRefine((operation, context) => {
        if (
          ['update', 'delete', 'upsert'].includes(operation.operation) &&
          operation.id == null
        ) {
          context.addIssue({
            code: 'custom',
            message: `'id' is required for ${operation.operation} operations`,
            path: ['id']
          })
        }

        if (
          ['create', 'update', 'upsert'].includes(operation.operation) &&
          operation.data == null
        ) {
          context.addIssue({
            code: 'custom',
            message: `'data' is required for ${operation.operation} operations`,
            path: ['data']
          })
        }
      })
  )

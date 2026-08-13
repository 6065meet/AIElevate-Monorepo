import { z } from 'zod'

export const EsHitSchema = z.object({
  _index: z.string(),
  _id: z.string(),
  _score: z.number().nullable(),
  _source: z.record(z.string(), z.any()),
  sort: z.array(z.union([z.string(), z.number(), z.null()])).optional(),
  // Computed runtime-field values requested via the search `fields` parameter.
  // ES returns each as an array, e.g. `{ variance_computed: [ -12.5 ] }`. Lets
  // callers use a runtime mapping as the single source for sort/filter AND the
  // displayed value, instead of re-deriving it from `_source`.
  fields: z.record(z.string(), z.array(z.any())).optional()
})

export const EsSearchResultsSchema = z.object({
  hits: z.object({
    total: z.object({
      value: z.number().int().nonnegative(),
      relation: z.string()
    }),
    hits: EsHitSchema.array()
  }),
  aggregations: z.record(z.string(), z.any()).optional()
})

export type EsSearchResults = z.infer<typeof EsSearchResultsSchema>

export const EsCreateDocumentResponseSchema = z.object({
  index: z.string(),
  doc_id: z.string(),
  result: z.enum(['created', 'updated']),
  version: z.number().int().nonnegative()
})

export const DeleteOrUpdateByQueryFailureSchema = z.object({
  _id: z.string().optional(),
  id: z.string().optional(),
  error: z.string().optional(),
  cause: z
    .object({
      reason: z.string().optional()
    })
    .optional()
})

export const DeletionErrorSchema = z.object({
  _id: z.string(),
  error: z.string(),
  message: z.string()
})

export const EntityDeletionResultSchema = z.object({
  deleted: z.number(),
  errors: z.array(DeletionErrorSchema)
})

export const DeleteByQueryResponseSchema = z.object({
  success: z.boolean(),
  deleted: z.number(),
  updated: z.number().optional(),
  total: z.number(),
  batches: z.number(),
  noops: z.number(),
  version_conflicts: z.number(),
  timed_out: z.boolean(),
  failures: z.array(DeleteOrUpdateByQueryFailureSchema)
})

export const UpdateByQueryResponseSchema = z.object({
  success: z.boolean(),
  deleted: z.number().optional(),
  updated: z.number(),
  total: z.number(),
  batches: z.number(),
  noops: z.number(),
  version_conflicts: z.number(),
  timed_out: z.boolean(),
  failures: z.array(DeleteOrUpdateByQueryFailureSchema)
})

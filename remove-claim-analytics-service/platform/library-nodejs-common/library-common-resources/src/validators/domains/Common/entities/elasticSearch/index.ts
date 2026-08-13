import { z } from 'zod'

export const EsHitSchema = z.object({
  _index: z.string(),
  _id: z.string(),
  _score: z.number().nullable(),
  _source: z.record(z.string(), z.any()),
  sort: z.array(z.union([z.string(), z.number()])).optional()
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

export const EsCreateDocumentResponseSchema = z.object({
  index: z.string(),
  doc_id: z.string(),
  result: z.enum(['created', 'updated']),
  version: z.number().int().nonnegative()
})

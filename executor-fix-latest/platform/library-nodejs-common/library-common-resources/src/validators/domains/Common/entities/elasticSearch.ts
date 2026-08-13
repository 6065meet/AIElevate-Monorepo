import { z } from 'zod'

export const EsSearchResultsSchema = z.object({
  hits: z.object({
    total: z.object({
      value: z.number().int().nonnegative(),
      relation: z.string()
    }),
    hits: z.array(
      z.object({
        _index: z.string(),
        _id: z.string(),
        _source: z.record(z.string(), z.any()),
        sort: z.array(z.union([z.string(), z.number()])).optional()
      })
    )
  }),
  aggregations: z.record(z.string(), z.any()).optional()
})

export const EsCreateDocumentResponseSchema = z.object({
  index: z.string(),
  doc_id: z.string(),
  result: z.enum(['created', 'updated']),
  version: z.number().int().nonnegative()
})

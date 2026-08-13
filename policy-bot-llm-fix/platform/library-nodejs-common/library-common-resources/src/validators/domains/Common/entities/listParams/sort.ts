import { z } from 'zod'
import { SortOrderEnumSchema } from '../sort'

/**
 * Transform ?sort=field1:asc,field2:desc into array of tuples, with
 * fields and order validated against the provided enum schemas.
 *
 * Also handles bracket notation: ?sort[0]=field1:asc&sort[1]=field2:desc
 */
export function createSortSchema<TSortFieldsEnum extends z.ZodTypeAny>(
  SortFieldsEnumSchema: TSortFieldsEnum
) {
  return z.object({
    sort: z
      .preprocess(
        val => {
          // Handle comma-separated string: "field1:asc,field2:desc"
          if (typeof val === 'string') {
            return val.split(',').map(item => {
              const [field, order] = item.split(':')
              return [field, order || 'asc']
            })
          }

          // Handle array of strings: ["field1:asc", "field2:desc"]
          if (Array.isArray(val) && val.every(v => typeof v === 'string')) {
            return val.map(item => {
              const [field, order] = item.split(':')
              return [field, order || 'asc']
            })
          }

          return val
        },
        z.array(z.tuple([SortFieldsEnumSchema, SortOrderEnumSchema]))
      )
      .optional()
  })
}

export type SortParams<T extends z.ZodTypeAny> = z.infer<
  ReturnType<typeof createSortSchema<T>>
>

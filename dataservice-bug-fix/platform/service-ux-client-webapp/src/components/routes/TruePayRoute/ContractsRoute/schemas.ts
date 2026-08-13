import { z } from 'zod'

/**
 * Shared schema for URL search parameters for the contracts route
 * This ensures consistency and maintainability
 */
export const contractsSearchSchema = z.object({
  // Pagination - always included in URL for shareable links
  page: z.coerce.number().min(1).optional(),
  pageSize: z.coerce.number().min(10).max(500).optional(),

  // Search
  search: z.string().optional(),

  // Sorting
  sort: z
    .enum([
      'id',
      'contractName',
      'payer',
      'organizationIds',
      'effectiveDate',
      'endDate',
      'status',
      'contract',
      /** Only used for column declarations */
      'actions'
    ])
    .optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),

  // Filters - arrays of selected values
  payers: z.array(z.string()).optional(),
  organizations: z.array(z.string()).optional(),
  statuses: z.array(z.string()).optional()
})

export type ContractsUrlState = z.infer<typeof contractsSearchSchema>

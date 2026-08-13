import { z } from 'zod'

/**
 * Shared schema for URL search parameters across all claim flow routes
 * This ensures consistency and maintainability across route files
 */
export const claimFlowSearchSchema = z.object({
  // Print parameter (for print functionality)
  print: z.boolean().optional(),

  // Pagination - now properly included in URL
  page: z.coerce.number().min(1).optional(),
  pageSize: z.coerce.number().min(10).max(500).optional(),

  // Sorting
  sort: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),

  // Filters - arrays of selected values
  patientNames: z.array(z.string()).optional(),
  claimIds: z.array(z.string()).optional(),
  patientIds: z.array(z.string()).optional(),
  payers: z.array(z.string()).optional(),
  claimStatuses: z.array(z.string()).optional(),
  encounterIds: z.array(z.string()).optional(),
  denialCodes: z.array(z.string()).optional(),

  // Date range filter (ISO date strings)
  lastUpdatedFrom: z.string().optional(),
  lastUpdatedTo: z.string().optional(),

  // Potential revenue range filter
  potentialRevenueRange: z.string().optional(),

  // Transient flag set when navigating from an email digest report.
  // Consumed on mount to show the report-source hint, then stripped from the URL.
  fromReport: z.coerce.boolean().optional()
})

export type ClaimFlowUrlState = z.infer<typeof claimFlowSearchSchema>

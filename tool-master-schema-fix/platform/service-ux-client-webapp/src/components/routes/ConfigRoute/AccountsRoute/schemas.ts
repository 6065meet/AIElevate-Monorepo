import { z } from 'zod'
import { SortOrderEnumSchema } from '@/library-common-resources/validators/domains/Common/entities/sort'
import { ACCOUNTS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'

export const AccountsSortFieldEnumSchema = z.enum(ACCOUNTS_SORTABLE_COLUMNS)

export const accountsSearchSchema = z.object({
  sort: AccountsSortFieldEnumSchema.optional(),
  sortOrder: SortOrderEnumSchema.optional(),
  emails: z.array(z.string()).optional(),
  names: z.array(z.string()).optional(),
  authTypes: z.array(z.string()).optional(),
  statuses: z.array(z.string()).optional(),
  roles: z.array(z.string()).optional(),
  lastSignIns: z.array(z.string()).optional()
})

export type AccountsUrlState = z.infer<typeof accountsSearchSchema>

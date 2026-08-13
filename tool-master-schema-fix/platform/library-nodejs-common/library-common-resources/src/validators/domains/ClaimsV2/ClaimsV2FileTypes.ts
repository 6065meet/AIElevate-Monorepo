import { z } from 'zod'

export const ClaimsV2ClaimFileTypeValues = [
  'EDI',
  'ERA',
  'PDF',
  'XML',
  'CSV',
  'TXT'
] as const

export const ClaimsV2ClaimFileTypeSchema = z.enum(ClaimsV2ClaimFileTypeValues)

export type ClaimsV2ClaimFileType = z.infer<typeof ClaimsV2ClaimFileTypeSchema>

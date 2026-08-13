import type { Schemas } from '@/library-common-resources/schemas'
import type { Nullish } from '@/library-common-resources/types/helpers'
import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'

export type AppealChangeType = 'none' | 'added' | 'removed' | 'modified'
export type AppealDataArgument = Nullish<Schemas.Diagnosis | Schemas.Procedure>

export interface AppealDataItem {
  type: string
  value?: string | null
  originalValue?: string | null
  description?: string | null
  changeType: AppealChangeType
  citation?: { id: string } | null
}

export type FileItemType = ClaimsV2Domain.ClaimsV2ClaimFileType

export interface FileItem {
  id?: string
  type: FileItemType
  name: string
  filename: string
  url: string
  dateUploaded: string
  uploadedAt: string
  content?: string | null
}

export interface GeneratedFileItem extends FileItem {
  claimId?: string
  type: 'EDI'
  x12_837: string | null
}

export function isInternalFileItem(
  file: GeneratedFileItem | FileItem
): file is GeneratedFileItem {
  return 'x12_837' in file
}

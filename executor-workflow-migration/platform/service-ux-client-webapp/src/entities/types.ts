import type { Schemas } from '@/library-common-resources/schemas'
import type { Nullish } from '@/library-common-resources/types/helpers'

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

export type FileItemType = 'EDI' | 'ERA' | 'PDF' | 'XML' | 'CSV'

export interface FileItem {
  type: FileItemType
  filename: string
  url: string
  uploadedAt: string
}

export interface GeneratedFileItem extends FileItem {
  claimId: string
  type: 'EDI'
  x12_837: string | null
}

export function isInternalFileItem(
  file: GeneratedFileItem | FileItem
): file is GeneratedFileItem {
  return (file as GeneratedFileItem).claimId !== undefined
}

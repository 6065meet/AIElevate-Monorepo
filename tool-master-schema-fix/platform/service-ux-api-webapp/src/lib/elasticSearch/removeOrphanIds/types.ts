import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import type { DataService } from '@/src/services/DataService'

export type SourceRecord = Record<string, unknown>

export type RemoveOrphanStats = {
  scanned_docs: number
  updated_docs: number
  failed_docs: number
  removed_reference_ids: number
}

export type RemoveOrphanIdsParams<TSource extends SourceRecord> = {
  dataService: DataService
  userContext: UserDomain.UserContext
  from: {
    index: string
    property: string
    idProperty?: string
  }
  basedOn: {
    index: string
    property: '_id' | string
  }
  pageSize?: number
  parseSource?: (source: unknown) => TSource
  transformUpdatedSource?: (args: {
    source: TSource
    validReferenceIds: string[]
    removedReferenceIds: string[]
  }) => TSource | Promise<TSource>
  validateUpdatedSource?: (source: TSource) => TSource
  onDocumentUpdated?: (args: {
    sourceId: string
    source: TSource
    updatedSource: TSource
    removedReferenceIds: string[]
  }) => Promise<void> | void
  onOrphanReferenceIdsDetected?: (
    removedReferenceIds: string[]
  ) => Promise<void> | void
  dryRun?: boolean
}

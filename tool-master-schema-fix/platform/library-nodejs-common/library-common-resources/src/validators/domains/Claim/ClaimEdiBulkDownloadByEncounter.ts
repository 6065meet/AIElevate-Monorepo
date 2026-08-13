import { z } from 'zod'
import { ClaimEdiBulkDownloadRequestSchema } from './ClaimEdiBulkDownload'

export const ClaimEdiBulkDownloadByEncounterParamsSchema = z.object({
  encounterId: z.string().min(1, 'encounterId cannot be empty')
})

export const ClaimEdiBulkDownloadByEncounterRequestSchema =
  ClaimEdiBulkDownloadRequestSchema.pick({
    archiveName: true,
    includeManifest: true,
    reason: true
  }).extend({
    // Encounter business ids are not globally unique — the same id can exist in
    // multiple organizations. The owning organization is required so the bulk
    // download resolves to a single org's claims instead of every org that
    // shares the encounter id (which would leak cross-org EDI files and report a
    // claim count larger than the encounter actually has).
    organizationId: z.string().trim().min(1, 'organizationId is required')
  })

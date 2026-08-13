import type { Readable } from 'node:stream'
import {
  NOT_FOUND_REASON,
  NotFoundError
} from '@/library-common-resources/errors/exceptions'
import { Schemas } from '@/library-common-resources/schemas'
import {
  createZipArchiveStream,
  type ZipArchiveEntry
} from '@/library-common-resources/utils/archives'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import type { EsQuery } from '@/library-common-resources/validators/domains/Common/entities/listParams/ListParamsToEsQuery'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import {
  buildOrganizationScopeFilters,
  buildOrgScopedNotFoundError,
  trackUserActivityEvent
} from '@/src/lib/routes-helper-functions'

/**
 * A claim to include in a bulk EDI archive.
 *
 * Claims carry two distinct identifiers: the Elasticsearch document `_id`
 * (`esId`, the value `getClaimEDIBuffer`/`getDocument` use to fetch the claim)
 * and the business claim id (`claimId`, the user-facing number shown on the
 * claims page). These differ, so the fetch id and the display id must be kept
 * separate. See ClaimsV2Service `_mapClaimToListItem` (`id: claim._id ?? claim.id`)
 * and RecoveryTimelineService `resolveClaimEsIdMap`.
 */
type ClaimEdiRef = {
  /** Elasticsearch document id used to fetch the claim's EDI document. */
  esId: string
  /** Business claim id shown to users (e.g. in the manifest). */
  claimId: string
}

/**
 * Handles claim EDI document retrieval and bulk EDI archive generation.
 *
 * Encapsulates the data access and streaming logic so ClaimController stays a
 * thin orchestrator. See ClaimEdiRef for the id model these methods rely on.
 */
export class ClaimEdiService extends BaseEnvironment {
  async getClaimEDIBuffer(
    claimId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<{ filename: string; content: string; mimeType: string }> {
    const document = await this._fetchClaimDocument(
      claimId,
      requestId,
      userId,
      scopeFilters
    )

    const results = Schemas.validators.claim.parse({
      ...document,
      created_at: new Date(document.created_at).toISOString(),
      updated_at: new Date(document.updated_at).toISOString()
    })

    const ediFile = results.recommendation?.x12_837

    if (!ediFile) {
      // Valid, authorized claim that simply has no rendered 837. Tagged so the
      // single-claim download route can answer 204 (nothing to download) while
      // the bulk archive still records it as a per-item miss in the manifest.
      throw new NotFoundError('EDI file not found for this claim', {
        reason: NOT_FOUND_REASON.noEdiContent
      })
    }

    await trackUserActivityEvent(this.environment, {
      event_type: 'file_837_downloaded',
      user_id: userId,
      request_id: requestId,
      claim_id: document.id,
      organization_ids: document.organization_id
        ? [document.organization_id]
        : undefined
    })

    return {
      filename: `Claim_${document.id}.edi`,
      content: ediFile,
      mimeType: 'application/edi-x12'
    }
  }

  /**
   * Fetches a claim's raw `_source` by Elasticsearch document id. When
   * `scopeFilters` are provided (Claim Flow v2 / beta callers), the claim is
   * fetched through an org-scoped search so a claim outside the caller's
   * accessible organizations resolves to "not found"; otherwise the original
   * unscoped `getDocument` behavior is preserved (bulk EDI / legacy callers).
   */
  private async _fetchClaimDocument(
    claimId: string,
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<any> {
    if (scopeFilters && scopeFilters.length > 0) {
      const source = await this.environment.dataService.getScopedDocumentSource(
        this.appConfigEntity.getEsIndex('claims'),
        claimId,
        scopeFilters,
        requestId,
        userId
      )

      if (!source) {
        throw await buildOrgScopedNotFoundError(this.environment, {
          index: this.appConfigEntity.getEsIndex('claims'),
          unscopedMatch: { ids: { values: [claimId] } },
          message: `EDI file not found for this claim`,
          requestId,
          userId
        })
      }

      return source
    }

    const response = await this.environment.dataService.getDocument(
      this.appConfigEntity.getEsIndex('claims'),
      claimId,
      requestId,
      userId
    )

    return response.properties
  }

  /**
   * Fetches EDI files for multiple claims and streams them as a zip archive.
   * The request `claimIds` are Elasticsearch document ids (the value used to
   * fetch each claim); they double as the display id in the manifest.
   * Deduplicates claim IDs and processes them one at a time to bound memory usage.
   * Always returns 200; per-item failures are reported in the manifest.
   */
  async getBulkClaimEdiArchive(
    body: ClaimDomain.ClaimEdiBulkDownloadRequest,
    requestId?: string,
    userId?: string
  ): Promise<{ filename: string; content: Readable; mimeType: string }> {
    const refs = body.claimIds.map(id => ({ esId: id, claimId: id }))

    return this._streamBulkClaimEdiArchive(
      refs,
      {
        archiveName: body.archiveName,
        includeManifest: body.includeManifest,
        reason: body.reason
      },
      requestId,
      userId
    )
  }

  /**
   * Streams EDI files for the given claim references as a zip archive.
   * Each ref carries the Elasticsearch document id (`esId`) used to fetch the
   * claim and the business `claimId` reported in the manifest. Refs are
   * deduplicated by `esId` and processed one at a time to bound memory usage.
   * Always returns 200; per-item failures are reported in the manifest.
   */
  private async _streamBulkClaimEdiArchive(
    refs: ClaimEdiRef[],
    options: {
      archiveName?: string
      includeManifest?: boolean
      reason?: string
    },
    requestId?: string,
    userId?: string,
    scopeFilters?: EsQuery[]
  ): Promise<{ filename: string; content: Readable; mimeType: string }> {
    const seenEsIds = new Set<string>()
    const uniqueRefs = refs.filter(ref => {
      if (seenEsIds.has(ref.esId)) {
        return false
      }

      seenEsIds.add(ref.esId)
      return true
    })

    const stats = {
      claimsRequested: uniqueRefs.length,
      claimsProcessed: 0,
      claimsSucceeded: 0,
      claimsFailed: 0
    }

    const errors: Array<{ claimId: string; message: string }> = []

    let firstSuccess:
      | { filename: string; content: string; mimeType: string }
      | undefined
    let startIndex = 0

    for (; startIndex < uniqueRefs.length; startIndex += 1) {
      const ref = uniqueRefs[startIndex]

      try {
        firstSuccess = await this.getClaimEDIBuffer(
          ref.esId,
          requestId,
          userId,
          scopeFilters
        )
        stats.claimsProcessed += 1
        stats.claimsSucceeded += 1
        startIndex += 1
        break
      } catch (error) {
        stats.claimsProcessed += 1
        stats.claimsFailed += 1

        const message =
          error instanceof Error ? error.message : 'Failed to retrieve EDI file'

        errors.push({
          claimId: ref.claimId,
          message
        })
      }
    }

    // Return 200 for valid requests with per-item errors in the manifest,
    // rather than throwing when all claims fail.
    // Force manifest when all claims failed so error details are always surfaced.
    const effectiveIncludeManifest = options.includeManifest || !firstSuccess

    const streamEntries = this._createBulkEdiZipEntries({
      firstSuccess,
      refs: uniqueRefs,
      startIndex,
      includeManifest: effectiveIncludeManifest,
      reason: options.reason,
      errors,
      stats,
      requestId,
      userId,
      scopeFilters
    })

    const archiveBaseName = this._buildArchiveBaseName(options.archiveName)
    const archiveContent = createZipArchiveStream(streamEntries)

    archiveContent.once('end', () => {
      this.logger.info({
        message: 'Generated bulk EDI archive',
        requestId,
        userId,
        metadata: {
          claimsRequested: stats.claimsRequested,
          claimsProcessed: stats.claimsProcessed,
          claimsArchived: stats.claimsSucceeded,
          failedCount: stats.claimsFailed,
          includeManifest: effectiveIncludeManifest,
          reason: options.reason
        }
      })
    })

    archiveContent.once('error', error => {
      this.logger.error({
        message: 'Failed while streaming bulk EDI archive',
        requestId,
        userId,
        metadata: {
          claimsRequested: stats.claimsRequested,
          claimsProcessed: stats.claimsProcessed,
          claimsArchived: stats.claimsSucceeded,
          failedCount: stats.claimsFailed,
          includeManifest: effectiveIncludeManifest,
          reason: options.reason,
          error: error instanceof Error ? error.message : 'Unknown stream error'
        }
      })
    })

    return {
      filename: `${archiveBaseName}.zip`,
      content: archiveContent,
      mimeType: 'application/zip'
    }
  }

  /**
   * Resolves all claims for an encounter and streams their EDI files as a zip archive.
   */
  async getBulkClaimEdiArchiveByEncounter(
    encounterId: string,
    body: ClaimDomain.ClaimEdiBulkDownloadByEncounterRequest,
    requestId?: string,
    userId?: string
  ): Promise<{ filename: string; content: Readable; mimeType: string }> {
    // Scope every read (the encounter claims search and each per-claim EDI
    // fetch) two ways:
    //   1. The user's accessible organizations (context-aware authorization
    //      boundary) — same as the list/detail endpoints.
    //   2. The single requested organization.
    // Encounter business ids are not globally unique, so the requested-org
    // filter keeps the download to one org rather than every org that shares the
    // id. Combining it with the accessible-org boundary means a request for an
    // org the user can't see intersects to nothing: the encounter resolves to no
    // claims and a 404 is returned, never another tenant's EDI files. See
    // ClaimEdiBulkDownloadByEncounterRequestSchema.
    const accessibleScopeFilters = await buildOrganizationScopeFilters(
      this.environment,
      undefined
    )
    const scopeFilters: EsQuery[] = [
      ...accessibleScopeFilters,
      { terms: { organization_id: [body.organizationId] } }
    ]

    const refs = await this._getClaimRefsForEncounter(
      encounterId,
      scopeFilters,
      requestId,
      userId
    )

    if (refs.length === 0) {
      // No claims for this org + encounter (an orphan encounter, or an org the
      // user can't see — both intersect to nothing). Nothing to download, so the
      // route answers 204 rather than 404. Tagged for that translation.
      throw new NotFoundError(`No claims found for encounter ${encounterId}`, {
        reason: NOT_FOUND_REASON.noEdiContent
      })
    }

    return this._streamBulkClaimEdiArchive(
      refs,
      {
        archiveName: body.archiveName ?? `encounter-${encounterId}-edi`,
        includeManifest: body.includeManifest ?? true,
        reason: body.reason
      },
      requestId,
      userId,
      scopeFilters
    )
  }

  /**
   * Async generator that yields zip entries for each claim EDI file,
   * then optionally yields a manifest.json entry with operation stats and per-item errors.
   * The first successful entry is pre-fetched by the caller to allow early failure detection
   * before the stream begins.
   */
  private async *_createBulkEdiZipEntries(params: {
    firstSuccess:
      | { filename: string; content: string; mimeType: string }
      | undefined
    refs: ClaimEdiRef[]
    startIndex: number
    includeManifest: boolean
    reason?: string
    errors: Array<{ claimId: string; message: string }>
    stats: {
      claimsRequested: number
      claimsProcessed: number
      claimsSucceeded: number
      claimsFailed: number
    }
    requestId?: string
    userId?: string
    scopeFilters?: EsQuery[]
  }): AsyncIterable<ZipArchiveEntry> {
    if (params.firstSuccess) {
      yield {
        filename: params.firstSuccess.filename,
        content: params.firstSuccess.content
      }
    }

    for (
      let index = params.startIndex;
      index < params.refs.length;
      index += 1
    ) {
      const ref = params.refs[index]

      try {
        const entry = await this.getClaimEDIBuffer(
          ref.esId,
          params.requestId,
          params.userId,
          params.scopeFilters
        )

        params.stats.claimsProcessed += 1
        params.stats.claimsSucceeded += 1

        yield {
          filename: entry.filename,
          content: entry.content
        }
      } catch (error) {
        params.stats.claimsProcessed += 1
        params.stats.claimsFailed += 1

        const message =
          error instanceof Error ? error.message : 'Failed to retrieve EDI file'

        params.errors.push({
          claimId: ref.claimId,
          message
        })
      }
    }

    if (params.includeManifest) {
      const manifest = {
        operation: 'edi:bulkDownload',
        claimsRequested: params.stats.claimsRequested,
        claimsProcessed: params.stats.claimsProcessed,
        claimsSucceeded: params.stats.claimsSucceeded,
        claimsFailed: params.stats.claimsFailed,
        ...(params.reason ? { reason: params.reason } : {}),
        generatedAt: new Date().toISOString(),
        errors: params.errors
      }

      yield {
        filename: 'manifest.json',
        content: JSON.stringify(manifest, null, 2)
      }
    }
  }

  /**
   * Returns all claims associated with an encounter by paging the claims index,
   * constrained to `scopeFilters` (the owning organization). Encounter business
   * ids are not globally unique, so the organization filter keeps results to a
   * single org rather than every org that shares the encounter id.
   * Each ref carries the Elasticsearch document id (`esId`, used to fetch the EDI
   * document) and the business claim id (`claimId`, from the `id` source field).
   */
  private async _getClaimRefsForEncounter(
    encounterId: string,
    scopeFilters: EsQuery[],
    requestId?: string,
    userId?: string
  ): Promise<ClaimEdiRef[]> {
    const refs: ClaimEdiRef[] = []
    const seenEsIds = new Set<string>()
    const pageSize = 500
    let searchAfter: unknown[] | undefined

    while (true) {
      const query: Record<string, unknown> = {
        size: pageSize,
        _source: ['id'],
        query: {
          bool: {
            filter: [
              {
                term: {
                  'encounter.id': encounterId
                }
              },
              ...scopeFilters
            ]
          }
        },
        sort: [{ id: { order: 'asc' } }]
      }

      if (searchAfter) {
        query.search_after = searchAfter
      }

      const response = await this.environment.dataService.searchRawDocuments(
        this.appConfigEntity.getEsIndex('claims'),
        query,
        requestId,
        userId
      )

      const hits = response.hits.hits

      if (hits.length === 0) {
        break
      }

      for (const hit of hits) {
        const esId = hit._id

        if (!esId || seenEsIds.has(esId)) {
          continue
        }

        seenEsIds.add(esId)
        refs.push({ esId, claimId: hit._source.id ?? esId })
      }

      if (hits.length < pageSize) {
        break
      }

      const lastSort = hits[hits.length - 1]?.sort

      if (!lastSort || lastSort.length === 0) {
        break
      }

      searchAfter = lastSort
    }

    return refs
  }

  /**
   * Sanitizes an optional user-supplied archive name, falling back to a timestamped default.
   */
  private _buildArchiveBaseName(input?: string): string {
    const fallback = `claims-edi-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}`

    if (!input) {
      return fallback
    }

    const sanitized = input.trim().replace(/[^A-Za-z0-9._-]/g, '_')
    return sanitized.length > 0 ? sanitized : fallback
  }
}

import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { ensureArray } from '@/library-common-resources/utils/guards'
import type {
  RemoveOrphanIdsParams,
  RemoveOrphanStats,
  SourceRecord
} from './types'

/**
 * Removes orphan IDs from documents in an Elasticsearch index based on the
 * existence of those IDs in another index.
 * This is useful for cleaning up references to deleted entities
 * (e.g., removing organization IDs from contracts when the organizations have been deleted).
 */
export async function removeOrphanIds<TSource extends SourceRecord>(
  params: RemoveOrphanIdsParams<TSource>
): Promise<RemoveOrphanStats> {
  const {
    dataService,
    userContext,
    from,
    basedOn,
    parseSource,
    transformUpdatedSource,
    validateUpdatedSource,
    onDocumentUpdated,
    onOrphanReferenceIdsDetected,
    pageSize = 500,
    dryRun = false
  } = params

  // Trust caller-provided id field for deterministic pagination.
  // Fall back to _doc when no id field is provided.
  const sortField = from.idProperty || '_doc'

  const baseQuery = {
    query: {
      exists: {
        field: from.property
      }
    },
    size: pageSize,
    sort: [{ [sortField]: 'asc' }]
  }

  let scannedDocs = 0
  let updatedDocs = 0
  let failedDocs = 0
  let removedReferenceIds = 0
  let searchAfter: unknown[] | undefined
  let hasMore = true

  while (hasMore) {
    const query = searchAfter
      ? { ...baseQuery, search_after: searchAfter }
      : baseQuery

    const searchResult = await dataService.searchRawDocuments(
      from.index,
      query,
      userContext.requestId,
      userContext.userId
    )

    const hits = searchResult.hits.hits

    if (hits.length === 0) {
      break
    }

    scannedDocs += hits.length

    const parsedDocs = hits.map(hit => {
      try {
        const parsedSource = parseSource
          ? parseSource(hit._source)
          : (hit._source as TSource)

        const source = parsedSource
        const sourceIdValue =
          (from.idProperty && source[from.idProperty]) ?? hit._id ?? source.id

        if (sourceIdValue == null || sourceIdValue === '') {
          throw new Error('Source document is missing id value')
        }

        const sourceId = String(sourceIdValue)
        const referenceIds = ensureArray(source[from.property])
          .filter(id => id != null && id !== '')
          .map(id => String(id))

        return {
          hit,
          source,
          sourceId,
          referenceIds,
          failed: false as const
        }
      } catch (error) {
        dataService.logger.error({
          message: 'Failed to parse source document in removeOrphanIds',
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: {
            sourceIndex: from.index,
            sourceDocumentId: hit._id,
            sourceReferenceProperty: from.property,
            basedOnIndex: basedOn.index,
            basedOnProperty: basedOn.property,
            error: getExceptionMessage(error)
          }
        })

        return {
          failed: true as const
        }
      }
    })

    const allReferenceIds = [
      ...new Set(
        parsedDocs.filter(doc => !doc.failed).flatMap(doc => doc.referenceIds)
      )
    ]

    let existingReferenceIds = new Set<string>()

    if (allReferenceIds.length > 0) {
      const referenceLookupQuery =
        basedOn.property === '_id'
          ? { ids: { values: allReferenceIds } }
          : { terms: { [basedOn.property]: allReferenceIds } }

      const referenceSearchResult = await dataService.searchRawDocuments(
        basedOn.index,
        {
          query: referenceLookupQuery,
          size: allReferenceIds.length
        },
        userContext.requestId,
        userContext.userId
      )

      existingReferenceIds = new Set(
        referenceSearchResult.hits.hits
          .map(hit => {
            if (basedOn.property === '_id') {
              return hit._id
            }

            return hit._source?.[basedOn.property]
          })
          .filter(id => id != null && id !== '')
          .map(id => String(id))
      )
    }

    const pageResults = await Promise.all(
      parsedDocs.map(async doc => {
        if (doc.failed) {
          return {
            failed: 1,
            updated: 0,
            removedReferenceIds: 0
          }
        }

        const { source, sourceId, referenceIds } = doc

        try {
          if (referenceIds.length === 0) {
            return {
              failed: 0,
              updated: 0,
              removedReferenceIds: 0
            }
          }

          const validReferenceIds = referenceIds.filter(id =>
            existingReferenceIds.has(id)
          )

          if (validReferenceIds.length === referenceIds.length) {
            return {
              failed: 0,
              updated: 0,
              removedReferenceIds: 0
            }
          }

          const docRemovedReferenceIds = referenceIds.filter(
            id => !existingReferenceIds.has(id)
          )

          let updatedSource = {
            ...source,
            [from.property]: validReferenceIds
          } as TSource

          if (transformUpdatedSource) {
            updatedSource = await transformUpdatedSource({
              source,
              validReferenceIds,
              removedReferenceIds: docRemovedReferenceIds
            })
          }

          if (validateUpdatedSource) {
            updatedSource = validateUpdatedSource(updatedSource)
          }

          if (!dryRun) {
            await dataService.createOrUpdateDocument(
              from.index,
              sourceId,
              updatedSource,
              userContext.requestId,
              userContext.userId
            )

            if (onDocumentUpdated) {
              await onDocumentUpdated({
                sourceId,
                source,
                updatedSource,
                removedReferenceIds: docRemovedReferenceIds
              })
            }
          }

          if (onOrphanReferenceIdsDetected) {
            await onOrphanReferenceIdsDetected(docRemovedReferenceIds)
          }

          return {
            failed: 0,
            updated: dryRun ? 0 : 1,
            removedReferenceIds: dryRun ? 0 : docRemovedReferenceIds.length
          }
        } catch (error) {
          dataService.logger.error({
            message: 'Failed to process source document in removeOrphanIds',
            requestId: userContext.requestId,
            userId: userContext.userId,
            metadata: {
              sourceIndex: from.index,
              sourceDocumentId: sourceId,
              sourceReferenceProperty: from.property,
              basedOnIndex: basedOn.index,
              basedOnProperty: basedOn.property,
              referenceIds,
              error: getExceptionMessage(error)
            }
          })

          return {
            failed: 1,
            updated: 0,
            removedReferenceIds: 0
          }
        }
      })
    )

    for (const pageResult of pageResults) {
      failedDocs += pageResult.failed
      updatedDocs += pageResult.updated
      removedReferenceIds += pageResult.removedReferenceIds
    }

    if (hits.length < pageSize) {
      hasMore = false
    } else {
      const lastHit = hits[hits.length - 1]

      // Guard against full pages returned without sort values to avoid re-reading
      // the same page forever when search_after cannot be generated.
      if (!lastHit.sort || lastHit.sort.length === 0) {
        hasMore = false
      } else {
        searchAfter = lastHit.sort
      }
    }
  }

  return {
    scanned_docs: scannedDocs,
    updated_docs: updatedDocs,
    failed_docs: failedDocs,
    removed_reference_ids: removedReferenceIds
  }
}

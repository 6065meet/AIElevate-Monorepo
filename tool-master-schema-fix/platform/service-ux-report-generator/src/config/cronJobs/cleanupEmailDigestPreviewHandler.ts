import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Creates the cron job handler that removes preview digest schedulers and reports.
 */
export function createCleanupEmailDigestPreviewHandler(
  environment: EnvironmentContainer
) {
  const DELETE_BATCH_SIZE = 10

  /**
   * Deletes IDs in bounded parallel batches to avoid overloading downstream services.
   */
  async function processBatchedDeletes(
    ids: string[],
    onDelete: (id: string) => Promise<void>
  ): Promise<void> {
    for (let i = 0; i < ids.length; i += DELETE_BATCH_SIZE) {
      const batch = ids.slice(i, i + DELETE_BATCH_SIZE)
      await Promise.all(batch.map(onDelete))
    }
  }

  return async () => {
    const logger = environment.getEnvironment().logger

    logger.info({
      message: 'Preview digest cleanup started',
      metadata: { jobId: 'cleanup-email-digest-preview' }
    })

    try {
      const schedulerIndex = environment.appConfigEntity.getEsIndex(
        'email_digest_schedulers'
      )
      const reportsIndex = environment.appConfigEntity.getEsIndex(
        'email_digest_reports'
      )

      const PAGE_SIZE = 100
      let searchAfter: Array<string | number | null> | undefined
      let deletedSchedulers = 0
      let deletedReports = 0

      while (true) {
        const previewPrefix = 'PREVIEW - '

        const schedulerQuery: Record<string, unknown> = {
          size: PAGE_SIZE,
          sort: [{ id: 'asc' }],
          query: {
            bool: {
              filter: [
                { term: { status: 'inactive' } },
                {
                  bool: {
                    should: [
                      { term: { preview: true } },
                      { term: { preview: 'true' } },
                      { prefix: { description: previewPrefix } },
                      { prefix: { email_title: previewPrefix } }
                    ],
                    minimum_should_match: 1
                  }
                }
              ]
            }
          }
        }

        if (searchAfter) {
          schedulerQuery.search_after = searchAfter
        }

        const schedulersResponse = await environment
          .getEnvironment()
          .dataService.searchRawDocuments(schedulerIndex, schedulerQuery)

        const schedulerHits = schedulersResponse.hits.hits
        if (schedulerHits.length === 0) {
          break
        }

        for (const hit of schedulerHits) {
          const schedulerId = String(hit._source.id || hit._id || '')
          if (!schedulerId) {
            continue
          }

          try {
            let reportSearchAfter: Array<string | number | null> | undefined

            while (true) {
              const reportsQuery: Record<string, unknown> = {
                size: PAGE_SIZE,
                sort: [{ id: 'asc' }],
                query: {
                  bool: {
                    filter: [{ term: { scheduler_id: schedulerId } }]
                  }
                }
              }

              if (reportSearchAfter) {
                reportsQuery.search_after = reportSearchAfter
              }

              const reportsResponse = await environment
                .getEnvironment()
                .dataService.searchRawDocuments(reportsIndex, reportsQuery)

              const reportHits = reportsResponse.hits.hits
              if (reportHits.length === 0) {
                break
              }

              const reportIds = reportHits
                .map(reportHit =>
                  String(reportHit._source.id || reportHit._id || '')
                )
                .filter(Boolean)

              await processBatchedDeletes(reportIds, async reportId => {
                try {
                  await environment
                    .getEnvironment()
                    .dataService.deleteDocument(reportsIndex, reportId)
                  deletedReports++
                } catch (reportDeleteError) {
                  logger.error({
                    message: 'Preview digest cleanup: failed to delete report',
                    metadata: {
                      jobId: 'cleanup-email-digest-preview',
                      schedulerId,
                      reportId,
                      error: getExceptionMessage(reportDeleteError)
                    }
                  })
                }
              })

              if (reportHits.length < PAGE_SIZE) {
                break
              }

              const lastReportSort = reportHits[reportHits.length - 1].sort
              if (!lastReportSort?.length) {
                break
              }
              reportSearchAfter = lastReportSort
            }

            await processBatchedDeletes([schedulerId], async id => {
              await environment
                .getEnvironment()
                .dataService.deleteDocument(schedulerIndex, id)
              deletedSchedulers++
            })
          } catch (schedulerError) {
            logger.error({
              message: 'Preview digest cleanup: failed to delete scheduler',
              metadata: {
                jobId: 'cleanup-email-digest-preview',
                schedulerId,
                error: getExceptionMessage(schedulerError)
              }
            })
          }
        }

        if (schedulerHits.length < PAGE_SIZE) {
          break
        }

        const lastSort = schedulerHits[schedulerHits.length - 1].sort
        if (!lastSort?.length) {
          break
        }
        searchAfter = lastSort
      }

      logger.info({
        message: 'Preview digest cleanup completed',
        metadata: {
          jobId: 'cleanup-email-digest-preview',
          deletedSchedulers,
          deletedReports
        }
      })
    } catch (error) {
      logger.error({
        message: 'Preview digest cleanup failed',
        metadata: {
          jobId: 'cleanup-email-digest-preview',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}

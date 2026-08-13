import { CronExpressionParser } from 'cron-parser'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import type { EnvironmentContainer } from '@/src/environment/EnvironmentContainer'

/**
 * Computes the next scheduled send date from a crontab expression in the
 * scheduler's IANA timezone, ensuring DST transitions are handled correctly.
 */
function computeNextSendDate(crontab: string, timezone: string): string {
  try {
    const iterator = CronExpressionParser.parse(crontab, {
      currentDate: new Date(),
      tz: timezone
    })
    return iterator.next().toDate().toISOString()
  } catch (err) {
    throw new Error(
      `Failed to compute next send date for crontab "${crontab}" in timezone "${timezone}": ${String(err)}`
    )
  }
}

/**
 * Delegates report date parameter calculation for a scheduler execution cycle.
 */
export function calculateReportDateParams(params: {
  scheduler: Pick<
    EmailDigestDomain.EmailDigestSchedulers,
    'frequency' | 'custom_interval' | 'custom_unit'
  >
  previousReportDateParams?: EmailDigestDomain.EmailDigestReportDateParams
  nextSendDate: string
  previousDateSent?: string
}): EmailDigestDomain.EmailDigestReportDateParams {
  return EmailDigestDomain.calculateReportDateParams(params)
}

/**
 * Creates the cron job handler that processes all due active email digest schedulers.
 */
export function createSendEmailDigestHandler(
  environment: EnvironmentContainer
) {
  return async () => {
    const logger = environment.getEnvironment().logger
    const now = new Date().toISOString()

    logger.info({
      message: 'Send email digest sweep started',
      metadata: { jobId: 'send-email-digest', now }
    })

    try {
      // Page through all due schedulers using search_after to avoid the
      // 10 000-hit window limit and to correctly handle any number of records.
      // Sorted by next_send_date + _id so the cursor is stable and deterministic.
      const PAGE_SIZE = 100
      let searchAfter: Array<string | number | null> | undefined
      let totalProcessed = 0

      while (true) {
        const requestBody: Record<string, unknown> = {
          size: PAGE_SIZE,
          // Use the `id` keyword field (not `_id`) as tiebreaker — sorting on
          // `_id` requires fielddata which is disabled by default in ES.
          sort: [{ next_send_date: 'asc' }, { id: 'asc' }],
          query: {
            bool: {
              filter: [
                { term: { status: 'active' } },
                { range: { next_send_date: { lte: now } } }
              ]
            }
          }
        }

        if (searchAfter) {
          requestBody.search_after = searchAfter
        }

        const response = await environment
          .getEnvironment()
          .dataService.searchRawDocuments(
            environment.appConfigEntity.getEsIndex('email_digest_schedulers'),
            requestBody
          )

        const hits = response.hits.hits

        if (hits.length === 0) break

        logger.info({
          message: `Send email digest sweep: processing page of ${hits.length} scheduler(s)`,
          metadata: {
            jobId: 'send-email-digest',
            pageSize: hits.length,
            totalProcessed
          }
        })

        for (const hit of hits) {
          const scheduler =
            EmailDigestDomain.validators.EmailDigestSchedulersSchema.parse(
              hit._source
            )

          try {
            const result = await environment
              .getEnvironment()
              .emailDigestExecutionService.executeBySchedulerId(scheduler.id)

            // Advance next_send_date and persist delivery fields in one atomic write.
            // Using the fresh hit._source as the base ensures no other fields are lost.
            const nextSendDate = computeNextSendDate(
              scheduler.crontab,
              scheduler.timezone || 'UTC'
            )
            const sentAt = new Date().toISOString()
            const reportDateParams = calculateReportDateParams({
              scheduler,
              previousReportDateParams: scheduler.report_date_params,
              nextSendDate,
              previousDateSent: scheduler?.last_report_results?.date_sent
            })
            const reportResults = {
              report_id: result.reportId,
              status: result.deliveryStatus,
              date_sent: sentAt,
              successful_email: result.successfulRecipients,
              failed_email: result.failedRecipients
            }

            const updatedScheduler = {
              ...scheduler,
              next_send_date: nextSendDate,
              report_date_params: reportDateParams,
              last_delivery_status: result.deliveryStatus,
              last_delivery_at: sentAt,
              last_delivery_error:
                result.failedRecipients.length > 0
                  ? result.failedRecipients.join(', ')
                  : null,
              last_report_id: result.reportId,
              last_report_results: reportResults
            }

            await environment
              .getEnvironment()
              .dataService.createOrUpdateDocument(
                environment.appConfigEntity.getEsIndex(
                  'email_digest_schedulers'
                ),
                scheduler.id,
                updatedScheduler
              )

            const reportDocument = await environment
              .getEnvironment()
              .dataService.getDocument(
                environment.appConfigEntity.getEsIndex('email_digest_reports'),
                result.reportId
              )

            await environment
              .getEnvironment()
              .dataService.createOrUpdateDocument(
                environment.appConfigEntity.getEsIndex('email_digest_reports'),
                result.reportId,
                {
                  ...reportDocument.properties,
                  report_results: reportResults
                }
              )

            logger.info({
              message: `Send email digest sweep: completed scheduler, next send: ${nextSendDate}`,
              metadata: {
                jobId: 'send-email-digest',
                schedulerId: scheduler.id,
                nextSendDate,
                deliveryStatus: result.deliveryStatus
              }
            })
          } catch (schedulerError) {
            logger.error({
              message: `Send email digest sweep: failed for scheduler`,
              metadata: {
                jobId: 'send-email-digest',
                schedulerId: scheduler.id,
                error: getExceptionMessage(schedulerError)
              }
            })
            // Continue processing remaining schedulers
          }

          totalProcessed++
        }

        // Fewer hits than PAGE_SIZE means this was the last page
        if (hits.length < PAGE_SIZE) break

        // Advance the cursor using the last hit's sort values.
        // If sort is missing (unexpected), break to avoid an infinite loop.
        const lastSort = hits[hits.length - 1].sort
        if (!lastSort?.length) break
        searchAfter = lastSort
      }

      logger.info({
        message: 'Send email digest sweep completed',
        metadata: { jobId: 'send-email-digest', processed: totalProcessed }
      })
    } catch (error) {
      logger.error({
        message: 'Send email digest sweep failed',
        metadata: {
          jobId: 'send-email-digest',
          error: getExceptionMessage(error)
        }
      })
      throw error
    }
  }
}

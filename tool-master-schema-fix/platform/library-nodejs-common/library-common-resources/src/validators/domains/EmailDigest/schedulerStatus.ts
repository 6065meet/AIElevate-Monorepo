import type { z } from 'zod'
import type {
  EmailDigestSchedulerStatusEnum,
  EmailDigestSchedulersSchema
} from './entities'

type EmailDigestSchedulerStatusSource = Pick<
  z.infer<typeof EmailDigestSchedulersSchema>,
  'status' | 'last_report_results'
>

export const EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUSES = [
  'failure',
  'partial_success'
] as const

const EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUS_SET = new Set<string>(
  EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUSES
)

/**
 * Returns true when a scheduler should be treated as error in the UI/API list views.
 */
export function isEmailDigestSchedulerInErrorState(
  scheduler: EmailDigestSchedulerStatusSource
): boolean {
  if (scheduler.status === 'error') {
    return true
  }

  const lastReportStatus = scheduler.last_report_results?.status

  if (!lastReportStatus) {
    return false
  }

  return EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUS_SET.has(lastReportStatus)
}

/**
 * Returns display status used by the scheduler grid and related UI badges.
 */
export function getEmailDigestSchedulerDisplayStatus(
  scheduler: EmailDigestSchedulerStatusSource
): z.infer<typeof EmailDigestSchedulerStatusEnum> {
  if (isEmailDigestSchedulerInErrorState(scheduler)) {
    return 'error'
  }

  return scheduler.status
}

/**
 * Returns true when next_send_date should be hidden/cleared from list responses.
 */
export function shouldHideEmailDigestSchedulerNextSendDate(
  scheduler: EmailDigestSchedulerStatusSource
): boolean {
  return (
    scheduler.status === 'inactive' ||
    isEmailDigestSchedulerInErrorState(scheduler)
  )
}

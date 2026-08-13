import * as ACData from 'adaptivecards-templating'
import notificationTemplate from './adaptiveCards/notification-default.json'
import { notificationApp } from './internal/initialize'
import { CronJob } from 'cron'
import { fetchFromApi } from './internal/apiClient'

export function getCurrentFormattedDate(): string {
  return new Date().toLocaleString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })
}

export function fetchDailyDigestData(): Promise<any> {
  return fetchFromApi('claims-analytics/api/v1/notifications/daily-digest')
}

export async function generateNotificationPayload(): Promise<any> {
  const data = await fetchDailyDigestData()

  return new ACData.Template(notificationTemplate).expand({
    $root: {
      title: 'Daily Digest',
      appName: `Revenue Recovery Notification Bot • ${getCurrentFormattedDate()}`,
      description: [
        'Here is your report for last 24 hours:',
        '',
        'Revenue KPIs:',
        `- Cost to collection: **${data.revenue_kpis.cost_to_collection}**`,
        `- Revenue collection rate: **${data.revenue_kpis.revenue_collection_rate}**`,
        `- Accounts receivable: **${data.revenue_kpis.accounts_receivable}**`,
        '',
        'Claim Statistics:',
        `- Denied Claims: **${data.claim_statistics.denied_claims}**`,
        `- Fixed Claims: **${data.claim_statistics.denied_claims_fixed}**`,
        `- Resubmitted Claims: **${data.claim_statistics.denied_claims_resubmitted}**`,
        '',
        'Platform Performance:',
        `- AI Predictions: **${data.platform_performance.ai_predictions}**`,
        `- Common Mistakes Detected: **${data.platform_performance.common_mistakes_detected}**`
      ].join('\n'),
      notificationUrl: 'https://ailevate.com'
    }
  })
}

export async function sendNotifications(
  notificationService: typeof notificationApp.notification,
  pageSize = 100
): Promise<void> {
  try {
    let continuationToken: string | undefined = undefined

    do {
      const pagedData = await notificationService.getPagedInstallations(
        pageSize,
        continuationToken
      )

      const installations = pagedData.data
      continuationToken = pagedData.continuationToken

      const payload = await generateNotificationPayload()

      for (const target of installations) {
        try {
          await target.sendAdaptiveCard(payload)
        } catch (error) {
          console.error('Failed to send notification to target:', error)
        }
      }
    } while (continuationToken)
  } catch (error) {
    console.error('Failed to process notifications:', error)
    throw error
  }
}

export function startNotificationCronJob(): CronJob {
  return CronJob.from({
    cronTime: '*/30 * * * * *',
    onTick: async () => {
      try {
        await sendNotifications(notificationApp.notification)
      } catch (error) {
        console.error('Notification cron job failed:', error)
      }
    },
    start: true,
    timeZone: 'America/New_York',
    runOnInit: false
  })
}

import {
  getCurrentFormattedDate,
  generateNotificationPayload,
  fetchDailyDigestData,
  sendNotifications,
  startNotificationCronJob
} from '../dailyDigestNotification'
import { fetchFromApi } from '../internal/apiClient'
import { notificationApp } from '../internal/initialize'
import { CronJob } from 'cron'

// Mock dependencies
jest.mock('../internal/apiClient')
jest.mock('../internal/initialize')

describe('dailyDigestNotification', () => {
  const mockData = {
    revenue_kpis: {
      cost_to_collection: 12.5,
      revenue_collection_rate: 87.2,
      accounts_receivable: 500000
    },
    claim_statistics: {
      denied_claims: 120,
      denied_claims_fixed: 50,
      denied_claims_resubmitted: 45
    },
    platform_performance: {
      ai_predictions: 200,
      common_mistakes_detected: 23
    }
  }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(fetchFromApi as jest.Mock).mockResolvedValue(mockData)
  })

  describe('getCurrentFormattedDate', () => {
    it('should return formatted date string', () => {
      const result = getCurrentFormattedDate()
      expect(result).toMatch(
        /[A-Za-z]{3}, [A-Za-z]{3} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M/
      )
    })
  })

  describe('fetchDailyDigestData', () => {
    it('should call fetchFromApi with correct endpoint', async () => {
      await fetchDailyDigestData()
      expect(fetchFromApi).toHaveBeenCalledWith(
        'claims-analytics/api/v1/notifications/daily-digest'
      )
    })
  })

  describe('generateNotificationPayload', () => {
    it('should generate correct notification payload', async () => {
      const payload = await generateNotificationPayload()

      expect(payload).toMatchObject({
        type: 'AdaptiveCard',
        version: '1.4',
        $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
        body: expect.arrayContaining([
          expect.objectContaining({
            type: 'TextBlock',
            text: 'Daily Digest',
            size: 'Large',
            weight: 'Bolder'
          }),
          expect.objectContaining({
            type: 'TextBlock',
            text: expect.stringContaining('Revenue Recovery Notification Bot'),
            size: 'Small',
            color: 'Accent'
          }),
          expect.objectContaining({
            type: 'TextBlock',
            text: expect.stringContaining('Revenue KPIs:')
          })
        ]),
        actions: expect.arrayContaining([
          expect.objectContaining({
            type: 'Action.OpenUrl',
            title: 'Details',
            url: 'https://ailevate.com'
          })
        ])
      })
    })
  })

  describe('sendNotifications', () => {
    const mockInstallations = [
      { sendAdaptiveCard: jest.fn().mockResolvedValue(undefined) }
    ]

    beforeEach(() => {
      const mockNotificationService = {
        getPagedInstallations: jest.fn().mockResolvedValue({
          data: mockInstallations,
          continuationToken: undefined
        })
      }
      ;(notificationApp.notification as any) = mockNotificationService
    })

    it('should send notifications to all installations', async () => {
      await sendNotifications(notificationApp.notification)
      expect(mockInstallations[0].sendAdaptiveCard).toHaveBeenCalled()
    })

    it('should handle errors gracefully', async () => {
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation()
      mockInstallations[0].sendAdaptiveCard.mockRejectedValue(
        new Error('Test error')
      )

      await sendNotifications(notificationApp.notification)

      expect(consoleErrorSpy).toHaveBeenCalled()
      consoleErrorSpy.mockRestore()
    })
  })
})

describe('dailyDigestNotification', () => {
  describe('startNotificationCronJob', () => {
    let cronJob: CronJob

    afterEach(() => {
      if (cronJob?.stop) {
        cronJob.stop()
      }
    })

    it('should create and start a cron job', () => {
      cronJob = startNotificationCronJob()
      expect(cronJob).toBeInstanceOf(CronJob)
      expect(cronJob.nextDate()).toBeDefined()
    })
  })
})

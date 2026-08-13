import { getSecureRandomNumber } from './lib/randomness'
import type { DailyDigest } from './types/daily-digest'

export const MOCK_DAILY_DIGEST: DailyDigest = {
  revenueKpis: {
    costToCollection: getSecureRandomNumber(0, 1000),
    revenueCollectionRate: getSecureRandomNumber(0, 1000),
    accountsReceivable: getSecureRandomNumber(0, 1000)
  },
  platformPerformance: {
    aiPredictions: getSecureRandomNumber(0, 1000),
    commonMistakesDetected: getSecureRandomNumber(0, 1000)
  },
  lastUpdated: '2025-03-03T12:00:00Z'
} as const

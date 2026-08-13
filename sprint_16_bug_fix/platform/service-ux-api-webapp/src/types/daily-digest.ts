export type DailyDigest = {
  revenueKpis: {
    costToCollection: number
    revenueCollectionRate: number
    accountsReceivable: number
  }
  platformPerformance: {
    aiPredictions: number
    commonMistakesDetected: number
  }
  lastUpdated: string
}

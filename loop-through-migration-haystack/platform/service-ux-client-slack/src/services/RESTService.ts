import 'dotenv/config'
import type { DailyDigest } from '../types/dailyDigest'
import type { DeniedClaims } from '../types/deniedClaimsTypes'
import { AI_GATEWAY_BASE_URL, type Endpoint } from '../types/endpoints'

const getJSON = async (endpoint: Endpoint) => {
  const url = (AI_GATEWAY_BASE_URL + endpoint) as string
  const fetchOptions: RequestInit = {
    method: 'get',
    headers: {
      'Content-Type': 'application/json'
    }
  }
  const result = await fetch(url, fetchOptions)
  return result.json()
}

export default class RESTService {
  async getDailyDigest(): Promise<DailyDigest> {
    if (process.env.MOCK_FETCH === 'TRUE') {
      const mockedDailyDigest: DailyDigest = {
        revenue_kpis: {
          cost_to_collection: 100000,
          revenue_collection_rate: 200,
          accounts_receivable: 500
        },
        claim_statistics: {
          denied_claims: 120,
          denied_claims_fixed: 50,
          denied_claims_resubmitted: 45
        },
        platform_performance: {
          ai_predictions: 99,
          common_mistakes_detected: 200
        }
      }
      return Promise.resolve(mockedDailyDigest)
    }
    return await getJSON('/claims-analytics/api/v1/notifications/daily-digest')
  }
  async getDeniedClaims(): Promise<DeniedClaims> {
    if (process.env.MOCK_FETCH === 'TRUE') {
      return Promise.resolve({
        denied_claims: 120,
        denied_claims_fixed: 50,
        denied_claims_resubmitted: 45
      })
    }
    return await getJSON('/claims-analytics/api/v1/denied-claims/')
  }
}

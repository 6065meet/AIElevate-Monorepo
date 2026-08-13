import RESTService from '../../services/RESTService'
import { AI_GATEWAY_BASE_URL } from '../../types/endpoints'
describe('RESTService', () => {
  let service: RESTService
  const OLD_ENV = process.env

  describe('getDeniedClaims', () => {
    beforeEach(() => {
      service = new RESTService()
      jest.resetAllMocks()
      jest.resetModules()
      process.env = { ...OLD_ENV } // Make a copy
    })

    afterAll(() => {
      process.env = OLD_ENV // Restore old environment
    })

    it('should return mocked denied claims data when MOCK_FETCH is true', async () => {
      process.env.MOCK_FETCH = 'TRUE'
      const expectedData = {
        denied_claims: 120,
        denied_claims_fixed: 50,
        denied_claims_resubmitted: 45
      }

      const data = await service.getDeniedClaims()
      expect(data).toEqual(expectedData)
    })

    it('should fetch and return JSON data when MOCK_FETCH is false', async () => {
      process.env.MOCK_FETCH = 'FALSE'
      const expectedData = {
        denied_claims: 1000,
        denied_claims_fixed: 550,
        denied_claims_resubmitted: 1
      }
      global.fetch = jest.fn(() =>
        Promise.resolve({
          json: () => Promise.resolve(expectedData)
        })
      ) as jest.Mock

      const data = await service.getDeniedClaims()
      expect(data).toEqual(expectedData)
      expect(global.fetch).toHaveBeenCalledWith(
        `${AI_GATEWAY_BASE_URL}/claims-analytics/api/v1/denied-claims/`,
        {
          method: 'get',
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )
    })
  })

  describe('getDailyDigest', () => {
    beforeEach(() => {
      service = new RESTService()
      jest.resetAllMocks()
      jest.resetModules()
      process.env = { ...OLD_ENV } // Make a copy
    })
  
    afterAll(() => {
      process.env = OLD_ENV // Restore old environment
    })
  
    it('should return mocked daily digest data when MOCK_FETCH is true', async () => {
      process.env.MOCK_FETCH = 'TRUE'
      const expectedData = {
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
  
      const data = await service.getDailyDigest()
      expect(data).toEqual(expectedData)
    })
  
    it('should fetch and return daily digest data when MOCK_FETCH is false', async () => {
      process.env.MOCK_FETCH = 'FALSE'
      const expectedData = {
        revenue_kpis: {
          cost_to_collection: 1,
          revenue_collection_rate: 2,
          accounts_receivable: 3
        },
        claim_statistics: {
          denied_claims: 4,
          denied_claims_fixed: 5,
          denied_claims_resubmitted: 6
        },
        platform_performance: {
          ai_predictions: 7,
          common_mistakes_detected: 8
        }
      }
      global.fetch = jest.fn(() =>
        Promise.resolve({
          json: () => Promise.resolve(expectedData)
        })
      ) as jest.Mock
  
      const data = await service.getDailyDigest()
      expect(data).toEqual(expectedData)
      expect(global.fetch).toHaveBeenCalledWith(
        `${AI_GATEWAY_BASE_URL}/claims-analytics/api/v1/notifications/daily-digest`,
        {
          method: 'get',
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )
    })
  })
  
})

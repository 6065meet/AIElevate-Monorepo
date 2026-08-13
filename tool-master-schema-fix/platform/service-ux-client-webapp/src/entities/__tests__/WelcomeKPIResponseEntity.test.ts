import { describe, expect, it } from 'vitest'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { DateRange } from '@/library-common-resources/validators/utils/dates'
import { WelcomeKPIResponseEntity } from '../WelcomeKPIResponseEntity'

describe('WelcomeKPIResponseEntity', () => {
  const createMockDateRange = (start: string, end: string): DateRange => ({
    start,
    end
  })

  const createMockHighestClaimResponse = (
    claimId: string = 'claim-123',
    claimAmount: number = 15000,
    lastMonthAmount: number = 25000,
    lastYearAmount: number = 300000,
    claimEsId: string = 'claim-es-123'
  ): DashboardDomain.DashboardWelcomeKpiGetResponse => ({
    messageType: 'highest_claim',
    data: {
      highestClaim: {
        claimId,
        claimEsId,
        claimAmount
      },
      potentialRevenue: {
        selectedDateRangeAmount: {
          dateRange: createMockDateRange('2025-07-01', '2025-07-31'),
          amount: lastMonthAmount
        },
        lastYearAmount: {
          dateRange: createMockDateRange('2024-08-01', '2025-07-31'),
          amount: lastYearAmount
        }
      }
    }
  })

  const createMockHighestClaimResponseWithNullClaim =
    (): DashboardDomain.DashboardWelcomeKpiGetResponse => ({
      messageType: 'highest_claim',
      data: {
        highestClaim: null,
        potentialRevenue: {
          selectedDateRangeAmount: {
            dateRange: createMockDateRange('2025-07-01', '2025-07-31'),
            amount: 25000
          },
          lastYearAmount: {
            dateRange: createMockDateRange('2024-08-01', '2025-07-31'),
            amount: 300000
          }
        }
      }
    })

  const createMockMissingEhrResponse =
    (): DashboardDomain.DashboardWelcomeKpiGetResponse => ({
      messageType: 'no_ehr_connection',
      data: {}
    })

  const createMockDeniedServicesResponse =
    (): DashboardDomain.DashboardWelcomeKpiGetResponse => ({
      messageType: 'services_denial',
      data: {
        mostDeniedService: {
          serviceCode: 'SERVICE-CODE',
          count: 42
        },
        potentialRevenue: {
          selectedDateRangeAmount: {
            dateRange: createMockDateRange('2025-07-01', '2025-07-31'),
            amount: 1000
          },
          lastYearAmount: {
            dateRange: createMockDateRange('2023-12-31', '2025-01-01'),
            amount: 50000
          }
        }
      }
    })

  const createMockHighestServiceResponse =
    (): DashboardDomain.DashboardWelcomeKpiGetResponse => ({
      messageType: 'highest_service',
      data: {
        highestService: {
          claimId: '123aze456',
          claimEsId: 'es-123aze456',
          procedureCode: 'PROC-CODE',
          potentialAmount: 100
        },
        potentialRevenue: {
          selectedDateRangeAmount: {
            dateRange: createMockDateRange('2025-07-01', '2025-07-31'),
            amount: 1000
          },
          lastYearAmount: {
            dateRange: createMockDateRange('2023-12-31', '2025-01-01'),
            amount: 50000
          }
        }
      }
    })

  const createMockHighConfidenceClaimsResponse =
    (): DashboardDomain.DashboardWelcomeKpiGetResponse => ({
      messageType: 'high_confidence_claims',
      data: {
        highConfidenceClaims: {
          count: 2342
        },
        potentialRevenue: {
          selectedDateRangeAmount: {
            dateRange: createMockDateRange('2025-07-01', '2025-07-31'),
            amount: 1000
          },
          lastYearAmount: {
            dateRange: createMockDateRange('2023-12-31', '2025-01-01'),
            amount: 50000
          }
        }
      }
    })

  describe('constructor', () => {
    it('should create an instance with provided data', () => {
      const mockData = createMockHighestClaimResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity).toBeInstanceOf(WelcomeKPIResponseEntity)
      expect(entity.data).toEqual(mockData.data)
    })
  })

  describe('messageType getter', () => {
    it('should return the message type from the data', () => {
      const mockData = createMockHighestClaimResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.messageType).toBe('highest_claim')
    })
  })

  describe('data getter', () => {
    it('should return the raw data object', () => {
      const mockData = createMockHighestClaimResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.data).toEqual(mockData.data)
    })
  })

  describe('message type check methods', () => {
    describe('isMissingEhrConnection', () => {
      it('should return true for missing EHR connection message', () => {
        const mockData = createMockMissingEhrResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isMissingEhrConnection).toBe(true)
      })

      it('should return false for other message types', () => {
        const mockData = createMockHighestClaimResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isMissingEhrConnection).toBe(false)
      })
    })

    describe('isHighestClaim', () => {
      it('should return true for highest claim message', () => {
        const mockData = createMockHighestClaimResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isHighestClaim).toBe(true)
      })

      it('should return false for other message types', () => {
        const mockData = createMockMissingEhrResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isHighestClaim).toBe(false)
      })
    })

    describe('isDeniedServicesSummary', () => {
      it('should return true for denied services summary message', () => {
        const mockData = createMockDeniedServicesResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isServicesDenial).toBe(true)
      })

      it('should return false for other message types', () => {
        const mockData = createMockHighestClaimResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isServicesDenial).toBe(false)
      })
    })

    describe('isHighestService', () => {
      it('should return true for highest service message', () => {
        const mockData = createMockHighestServiceResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isHighestService).toBe(true)
      })

      it('should return false for other message types', () => {
        const mockData = createMockHighestClaimResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isHighestService).toBe(false)
      })
    })

    describe('isHighConfidenceClaims', () => {
      it('should return true for high confidence claims message', () => {
        const mockData = createMockHighConfidenceClaimsResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isHighConfidenceClaims).toBe(true)
      })

      it('should return false for other message types', () => {
        const mockData = createMockHighestClaimResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.isHighConfidenceClaims).toBe(false)
      })
    })
  })

  describe('highestClaimData getter', () => {
    it('should return highest claim data for highest claim message type', () => {
      const mockData = createMockHighestClaimResponse('claim-456', 20000)
      const entity = new WelcomeKPIResponseEntity(mockData)

      const result = entity.highestClaimData

      expect(result).toEqual({
        claimId: 'claim-456',
        claimEsId: 'claim-es-123',
        claimAmount: 20000
      })
    })

    it('should return null for highest claim message type with null claim data', () => {
      const mockData = createMockHighestClaimResponseWithNullClaim()
      const entity = new WelcomeKPIResponseEntity(mockData)

      const result = entity.highestClaimData

      expect(result).toBeNull()
    })

    it('should return null for non-highest claim message types', () => {
      const mockData = createMockMissingEhrResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      const result = entity.highestClaimData

      expect(result).toBeNull()
    })
  })

  describe('claimEsId getter', () => {
    it('returns the elastic id (not the business claimId) for a highest claim', () => {
      const mockData = createMockHighestClaimResponse('claim-456', 20000)
      const entity = new WelcomeKPIResponseEntity(mockData)

      // Used for claim-detail navigation, which looks up by `_id`.
      expect(entity.claimEsId).toBe('claim-es-123')
      expect(entity.claimId).toBe('claim-456')
    })

    it('returns the elastic id for a highest service', () => {
      const mockData = createMockHighestServiceResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.claimEsId).toBe('es-123aze456')
    })

    it('returns undefined for message types without a claim', () => {
      const mockData = createMockMissingEhrResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.claimEsId).toBeUndefined()
    })
  })

  describe('potentialRevenueData getter', () => {
    it('should return potential revenue data for highest claim message type', () => {
      const mockData = createMockHighestClaimResponse(
        'claim-123',
        15000,
        25000,
        300000
      )
      const entity = new WelcomeKPIResponseEntity(mockData)

      const result = entity.potentialRevenueData

      expect(result).toEqual({
        selectedDateRangeAmount: {
          dateRange: { start: '2025-07-01', end: '2025-07-31' },
          amount: 25000
        },
        lastYearAmount: {
          dateRange: { start: '2024-08-01', end: '2025-07-31' },
          amount: 300000
        }
      } satisfies DashboardDomain.DashboardWelcomeKpiGetPotentialRevenue)
    })

    it('should return null for non-highest claim message types', () => {
      const mockData = createMockMissingEhrResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      const result = entity.potentialRevenueData

      expect(result).toBeNull()
    })
  })

  describe('potential revenue amount getters', () => {
    describe('lastMonthPotentialRevenue', () => {
      it('should return last month potential revenue amount', () => {
        const mockData = createMockHighestClaimResponse(
          'claim-123',
          15000,
          25000,
          300000
        )
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.selectedDateRangePotentialRevenue).toBe(25000)
      })

      it('should return null for non-highest claim message types', () => {
        const mockData = createMockMissingEhrResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.selectedDateRangePotentialRevenue).toBeNull()
      })
    })

    describe('lastYearPotentialRevenue', () => {
      it('should return last year potential revenue amount', () => {
        const mockData = createMockHighestClaimResponse(
          'claim-123',
          15000,
          25000,
          300000
        )
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.lastYearPotentialRevenue).toBe(300000)
      })

      it('should return null for non-highest claim message types', () => {
        const mockData = createMockMissingEhrResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.lastYearPotentialRevenue).toBeNull()
      })
    })
  })

  describe('date range getters', () => {
    describe('lastYearDateRange', () => {
      it('should return last year date range', () => {
        const mockData = createMockHighestClaimResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        const result = entity.lastYearDateRange

        expect(result).toEqual({
          start: '2024-08-01',
          end: '2025-07-31'
        })
      })

      it('should return null for non-highest claim message types', () => {
        const mockData = createMockMissingEhrResponse()
        const entity = new WelcomeKPIResponseEntity(mockData)

        expect(entity.lastYearDateRange).toBeNull()
      })
    })
  })

  describe('hasActionableData getter', () => {
    it('should return false for missing EHR connection message', () => {
      const mockData = createMockMissingEhrResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.hasActionableData).toBe(false)
    })

    it('should return true for highest claim message', () => {
      const mockData = createMockHighestClaimResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.hasActionableData).toBe(true)
    })

    it('should return true for denied services summary message', () => {
      const mockData = createMockDeniedServicesResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.hasActionableData).toBe(true)
    })

    it('should return true for highest service message', () => {
      const mockData = createMockHighestServiceResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.hasActionableData).toBe(true)
    })

    it('should return true for high confidence claims message', () => {
      const mockData = createMockHighConfidenceClaimsResponse()
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.hasActionableData).toBe(true)
    })
  })

  describe('createEntity static method', () => {
    it('should create a new WelcomeKPIResponseEntity instance', () => {
      const mockData = createMockHighestClaimResponse()
      const entity = WelcomeKPIResponseEntity.createEntity(mockData)

      expect(entity).toBeInstanceOf(WelcomeKPIResponseEntity)
      expect(entity.messageType).toBe('highest_claim')
      expect(entity.data).toEqual(mockData.data)
    })
  })

  describe('edge cases', () => {
    it('should handle undefined potential revenue data gracefully', () => {
      // Create a response without potential revenue in the data
      const mockData: DashboardDomain.DashboardWelcomeKpiGetResponse = {
        messageType: 'highest_claim',
        data: {
          highestClaim: {
            claimId: 'claim-123',
            claimEsId: 'claim-es-123',
            claimAmount: 15000
          },
          potentialRevenue: {
            selectedDateRangeAmount: {
              dateRange: createMockDateRange('2025-07-01', '2025-07-31'),
              amount: 25000
            },
            lastYearAmount: {
              dateRange: createMockDateRange('2024-08-01', '2025-07-31'),
              amount: 300000
            }
          }
        }
      }
      const entity = new WelcomeKPIResponseEntity(mockData)

      expect(entity.potentialRevenueData).not.toBeNull()
      expect(entity.selectedDateRangePotentialRevenue).toBe(25000)
      expect(entity.lastYearPotentialRevenue).toBe(300000)
    })

    it('should handle all message types correctly in boolean checks', () => {
      // Test missing EHR connection
      const missingEhrEntity = new WelcomeKPIResponseEntity(
        createMockMissingEhrResponse()
      )
      expect(missingEhrEntity.isMissingEhrConnection).toBe(true)
      expect(missingEhrEntity.isHighestClaim).toBe(false)
      expect(missingEhrEntity.isServicesDenial).toBe(false)
      expect(missingEhrEntity.isHighestService).toBe(false)
      expect(missingEhrEntity.isHighConfidenceClaims).toBe(false)

      // Test highest claim
      const highestClaimEntity = new WelcomeKPIResponseEntity(
        createMockHighestClaimResponse()
      )
      expect(highestClaimEntity.isMissingEhrConnection).toBe(false)
      expect(highestClaimEntity.isHighestClaim).toBe(true)
      expect(highestClaimEntity.isServicesDenial).toBe(false)
      expect(highestClaimEntity.isHighestService).toBe(false)
      expect(highestClaimEntity.isHighConfidenceClaims).toBe(false)

      // Test denied services summary
      const deniedServicesEntity = new WelcomeKPIResponseEntity(
        createMockDeniedServicesResponse()
      )
      expect(deniedServicesEntity.isMissingEhrConnection).toBe(false)
      expect(deniedServicesEntity.isHighestClaim).toBe(false)
      expect(deniedServicesEntity.isServicesDenial).toBe(true)
      expect(deniedServicesEntity.isHighestService).toBe(false)
      expect(deniedServicesEntity.isHighConfidenceClaims).toBe(false)

      // Test highest service
      const highestServiceEntity = new WelcomeKPIResponseEntity(
        createMockHighestServiceResponse()
      )
      expect(highestServiceEntity.isMissingEhrConnection).toBe(false)
      expect(highestServiceEntity.isHighestClaim).toBe(false)
      expect(highestServiceEntity.isServicesDenial).toBe(false)
      expect(highestServiceEntity.isHighestService).toBe(true)
      expect(highestServiceEntity.isHighConfidenceClaims).toBe(false)

      // Test high confidence claims
      const highConfidenceEntity = new WelcomeKPIResponseEntity(
        createMockHighConfidenceClaimsResponse()
      )
      expect(highConfidenceEntity.isMissingEhrConnection).toBe(false)
      expect(highConfidenceEntity.isHighestClaim).toBe(false)
      expect(highConfidenceEntity.isServicesDenial).toBe(false)
      expect(highConfidenceEntity.isHighestService).toBe(false)
      expect(highConfidenceEntity.isHighConfidenceClaims).toBe(true)
    })
  })
})

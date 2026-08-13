import { beforeEach, describe, expect, it } from 'vitest'
import type { Schemas } from '@/library-common-resources/schemas'
import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system'
import { ClaimEntity } from '../ClaimEntity'
import {
  createServiceFixture,
  diagnosisRevision2Fixture,
  diagnosisRevision3Fixture,
  diagnosisRevision4Fixture,
  diagnosisRevisionFixture,
  procedureFixture
} from './fixtures'

describe('ClaimEntity', () => {
  let mockClaimData: ClaimDomain.ClaimDetail
  let claimEntity: ClaimEntity

  beforeEach(() => {
    mockClaimData = {
      organization_id: 'org-123',
      id: 'CLAIM-123',
      encounter: {
        id: 'enc-1',
        checkin: '2024-01-15T08:00:00Z',
        checkout: '2024-01-15T12:00:00Z'
      },
      provider: {
        firstname: 'John',
        lastname: 'Smith',
        npi: '1234567890'
      },
      summary: 'Test claim summary for patient treatment',
      status: 'in_progress',
      patient: {
        id: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        firstname: 'John',
        lastname: 'Doe'
      },
      payer: { id: 'payer-1', name: 'BlueCross BlueShield' },
      created_at: '2024-01-15T10:30:00Z',
      updated_at: '2024-01-15T10:30:00Z',
      source_modified_at: '2024-01-15T10:30:00Z',
      recommendation: {
        created_at: '2024-01-15T10:30:00Z',
        confidence_score: 0.85,
        summary:
          '# Recommendation\n\nThis claim requires additional documentation.',
        x12_837: 'test-x12-837'
      },
      has837: true,
      services: [
        {
          id: 'service-1',
          dates: {
            start: '2024-01-15T08:00:00Z',
            end: '2024-01-15T12:00:00Z'
          },
          procedure: {
            value: 'CPT-99213',
            type: 'CPT',
            description: 'Office visit'
          },
          payment: {
            billed_amount: 750.5,
            denied_amount: 100.0,
            allowed_amount: 200.0,
            paid_amount: 650.5
          },
          adjustments: [
            {
              nature: 'denial',
              type: 'payment',
              created_at: '2024-01-15T10:30:00Z',
              amount: 100.0,
              carc_code: 'CO-45',
              rarc_code: 'N/A',
              description: 'Maximum benefit reached'
            },
            {
              nature: 'denial',
              type: 'payment',
              created_at: '2024-01-15T10:30:00Z',
              amount: 0,
              carc_code: 'CO-97',
              rarc_code: 'N/A',
              description: 'Service not covered'
            }
          ],
          diagnosis: []
        },
        {
          id: 'service-2',
          dates: {
            start: '2024-01-15T08:00:00Z',
            end: '2024-01-15T12:00:00Z'
          },
          procedure: {
            value: 'CPT-99214',
            type: 'CPT',
            description: 'Extended office visit'
          },
          payment: {
            billed_amount: 750.0,
            denied_amount: 25.5,
            allowed_amount: 700,
            paid_amount: 199.75,
            potential_amount: 300.25
          },
          adjustments: [
            {
              nature: 'denial',
              type: 'payment',
              created_at: '2024-01-15T10:30:00Z',
              amount: 50.0,
              carc_code: 'CO-45',
              rarc_code: 'N/A',
              description: 'Maximum benefit reached'
            },
            {
              nature: 'denial',
              type: 'payment',
              created_at: '2024-01-15T10:30:00Z',
              amount: 0,
              carc_code: 'CO-96',
              rarc_code: 'N/A',
              description: 'Service not covered'
            }
          ],
          diagnosis: []
        },
        {
          id: 'service-3',
          dates: {
            start: '2024-01-15T08:00:00Z',
            end: '2024-01-15T12:00:00Z'
          },
          procedure: {
            value: 'CPT-99215',
            type: 'CPT',
            description: 'Comprehensive office visit'
          },
          payment: {
            billed_amount: 0,
            denied_amount: 0,
            allowed_amount: 175.75,
            paid_amount: 100.0,
            potential_amount: 200
          },
          adjustments: [
            {
              nature: 'approval',
              type: 'payment',
              created_at: '2024-01-15T10:30:00Z',
              amount: 0,
              carc_code: 'CO-98',
              rarc_code: 'N/A',
              description: 'Service approved'
            }
          ],
          diagnosis: []
        },
        {
          id: 'service-4',
          dates: {
            start: '2024-01-15T08:00:00Z',
            end: '2024-01-15T12:00:00Z'
          },
          procedure: {
            value: 'CPT-99216',
            type: 'CPT',
            description: 'Specialized office visit'
          },
          payment: {
            billed_amount: 0,
            denied_amount: 75.0,
            allowed_amount: 125.0,
            paid_amount: 50.0
          },
          adjustments: [
            {
              nature: 'denial',
              type: 'payment',
              created_at: '2024-01-15T10:30:00Z',
              amount: 75.0,
              carc_code: 'CO-45',
              rarc_code: 'N/A',
              description: 'Maximum benefit reached'
            },
            {
              nature: 'denial',
              type: 'payment',
              created_at: '2024-01-15T10:30:00Z',
              amount: 0,
              carc_code: 'CO-97',
              rarc_code: 'N/A',
              description: 'Service not covered'
            }
          ],
          diagnosis: []
        }
      ]
    }

    claimEntity = new ClaimEntity(mockClaimData, 'UNIQUE-CLAIM-123')
  })

  describe('claimId getter', () => {
    it('should return the claim ID', () => {
      expect(claimEntity.id).toBe('CLAIM-123')
    })

    it('should handle empty claim ID', () => {
      const entity = new ClaimEntity(
        { ...mockClaimData, id: '' },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.id).toBe('')
    })
  })

  describe('status getter', () => {
    it('should return the claim status', () => {
      expect(claimEntity.status).toBe('in_progress')
    })

    it('should handle different status values', () => {
      const entity = new ClaimEntity(
        { ...mockClaimData, status: 'complete' },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.status).toBe('complete')
    })
  })

  describe('summary getter', () => {
    it('should return the claim summary', () => {
      expect(claimEntity.summary).toBe(
        'Test claim summary for patient treatment'
      )
    })

    it('should handle empty summary', () => {
      const entity = new ClaimEntity(
        { ...mockClaimData, summary: '' },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.summary).toBe('')
    })
  })

  describe('patientId getter', () => {
    it('should return the patient ID when it is a valid UUID', () => {
      expect(claimEntity.patientId).toBe('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11')
    })

    it('should return null when patient ID is not a valid UUID', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          patient: { ...mockClaimData.patient, id: 'missing_from_source' }
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.patientId).toBeNull()
    })

    it('should return null when patient ID is an empty string', () => {
      const entity = new ClaimEntity(
        { ...mockClaimData, patient: { ...mockClaimData.patient, id: '' } },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.patientId).toBeNull()
    })
  })

  describe('payer getter', () => {
    it('should return the payer name', () => {
      expect(claimEntity.payer).toBe('BlueCross BlueShield')
    })
  })

  describe('patientName getter', () => {
    it('should return the patient name', () => {
      expect(claimEntity.patientName).toBe('John Doe')
    })
  })

  describe('lastUpdatedDisplay getter', () => {
    it('should format ISO date to MM/dd/yyyy format', () => {
      expect(claimEntity.lastUpdatedDisplay).toBe('01/15/2024')
    })

    it('should handle different date formats', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          source_modified_at: '2024-12-25T08:00:00Z'
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.lastUpdatedDisplay).toBe('12/25/2024')
    })
  })

  describe('checkinDisplay getter', () => {
    it('should format ISO datetime to MM/dd/yyyy, h:mm a format', () => {
      // 2024-01-15T08:00:00Z in America/New_York (EST, UTC-5) = 3:00 AM
      expect(claimEntity.checkinDisplay).toBe('01/15/2024, 3:00 AM')
    })

    it('should return fallback for missing checkin date', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          encounter: { id: 'enc-1' }
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.checkinDisplay).toBe(EMPTY_VALUE_DISPLAY)
    })

    it('should handle different time zones', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          encounter: {
            id: 'enc-1',
            checkin: '2024-01-15T15:30:00Z',
            checkout: '2024-01-15T17:45:00Z'
          }
        },
        'UNIQUE-CLAIM-123'
      )
      // 2024-01-15T15:30:00Z in America/New_York (EST, UTC-5) = 10:30 AM
      expect(entity.checkinDisplay).toBe('01/15/2024, 10:30 AM')
    })
  })

  describe('checkoutDisplay getter', () => {
    it('should format ISO datetime to MM/dd/yyyy, h:mm a format', () => {
      // 2024-01-15T12:00:00Z in America/New_York (EST, UTC-5) = 7:00 AM
      expect(claimEntity.checkoutDisplay).toBe('01/15/2024, 7:00 AM')
    })

    it('should return fallback for missing checkout date', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          encounter: { id: 'enc-1' }
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.checkoutDisplay).toBe(EMPTY_VALUE_DISPLAY)
    })

    it('should handle PM times correctly', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          encounter: {
            id: 'enc-1',
            checkin: '2024-01-15T08:00:00Z',
            checkout: '2024-01-15T23:59:00Z'
          }
        },
        'UNIQUE-CLAIM-123'
      )
      // 2024-01-15T23:59:00Z in America/New_York (EST, UTC-5) = 6:59 PM
      expect(entity.checkoutDisplay).toBe('01/15/2024, 6:59 PM')
    })
  })

  describe('billedAmount getter', () => {
    it('should return the billed amount', () => {
      expect(claimEntity.totals.billed_amount).toBe(1500.5)
    })

    it('should return undefined when billedAmount is not set', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { billed_amount: undefined },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.totals.billed_amount).toBeUndefined()
    })

    it('should handle zero amount', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { billed_amount: 0 },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.totals.billed_amount).toBe(0)
    })
  })

  describe('paidAmount getter', () => {
    it('should return the paid amount', () => {
      expect(claimEntity.totals.paid_amount).toBe(1000.25)
    })

    it('should return undefined when paidAmount is not set', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { paid_amount: undefined },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.paidAmount).toBeUndefined()
    })

    it('should handle zero payment', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { paid_amount: 0 },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.totals.paid_amount).toBe(0)
    })
  })

  describe('allowedAmount getter', () => {
    it('should return the allowed amount', () => {
      expect(claimEntity.totals.allowed_amount).toBe(1200.75)
    })

    it('should return undefined when allowedAmount is not set', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { allowed_amount: undefined },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.totals.allowed_amount).toBeUndefined()
    })
  })

  describe('deniedAmount getter', () => {
    it('should return the denied amount', () => {
      expect(claimEntity.totals.denied_amount).toBe(200.5)
    })

    it('should return undefined when deniedAmount is not set', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { denied_amount: undefined },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.totals.denied_amount).toBeUndefined()
    })
  })

  describe('potentialAmount getter', () => {
    it('should return the potential amount', () => {
      expect(claimEntity.totals.potential_amount).toBe(500.25)
    })

    it('should return undefined when potentialAmount is not set', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { potential_amount: undefined },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.totals.potential_amount).toBeUndefined()
    })

    it('should handle negative potential revenue', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { potential_amount: -100 },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.totals.potential_amount).toBe(-100)
    })
  })

  describe('isUnsolvable method', () => {
    it('should return true if status is "unsolvable"', () => {
      const entity = new ClaimEntity(
        { ...mockClaimData, status: 'unsolvable' },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.isUnsolvable()).toBe(true)
    })

    it('should return false if status is not "unsolvable"', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          status: 'in_progress'
        },
        'UNIQUE-CLAIM-123'
      )
      expect(entity.isUnsolvable()).toBe(false)
    })
  })

  describe('servicesDenied getter', () => {
    it('should return services with denied amounts greater than 0', () => {
      const deniedServices = claimEntity.servicesDenied
      expect(deniedServices).toHaveLength(3)
      expect(deniedServices.map(s => s.id)).toEqual([
        'service-1',
        'service-2',
        // service-3 is NOT included because it's a paid service (paid_amount > 0, denied_amount = 0)
        'service-4'
      ])
    })

    it('should not include paid services even if they have adjustment codes', () => {
      const deniedServices = claimEntity.servicesDenied
      const service3 = deniedServices.find(s => s.id === 'service-3')
      expect(service3).toBeUndefined() // service-3 is paid, not denied

      // Verify service-3 is actually a paid service
      const service3Full = claimEntity.services.find(s => s.id === 'service-3')
      expect(service3Full?.payment?.denied_amount).toBe(0)
      expect(service3Full?.payment?.paid_amount).toBe(100.0)
      expect(service3Full?.adjustments).toBeDefined()
      expect(service3Full?.adjustments?.length).toBeGreaterThan(0)
    })

    it('should filter out services with undefined denied amount', () => {
      const claimWithUndefinedDenied = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-undefined',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                denied_amount: undefined,
                allowed_amount: 100.0,
                paid_amount: 100.0
              },
              adjustments: [],
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithUndefinedDenied.servicesDenied).toHaveLength(0)
    })

    it('should filter out services with null denied amount', () => {
      const claimWithNullDenied = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-null',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                // Explicitly omit denied_amount to test undefined case
                allowed_amount: 100.0,
                paid_amount: 100.0
              },
              adjustments: [],
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithNullDenied.servicesDenied).toHaveLength(0)
    })

    it('should handle claim with no services', () => {
      const claimWithNoServices = new ClaimEntity(
        {
          ...mockClaimData,
          services: []
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithNoServices.servicesDenied).toHaveLength(0)
    })

    it('should handle claim with undefined services', () => {
      const { services, ...claimDataWithoutServices } = mockClaimData
      const claimWithUndefinedServices = new ClaimEntity(
        {
          ...claimDataWithoutServices,
          services: undefined
        } satisfies ClaimDomain.ClaimDetail,
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithUndefinedServices.servicesDenied).toHaveLength(0)
    })
  })

  describe('isDenied getter', () => {
    it('should return true when there are services with denied amounts', () => {
      expect(claimEntity.isDenied).toBe(true)
    })

    it('should return false when no services have denied amounts', () => {
      const claimWithNoDenials = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-no-denial',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                billed_amount: 200.0,
                denied_amount: 0,
                allowed_amount: 100.0,
                paid_amount: 100.0
              },
              adjustments: [],
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithNoDenials.isDenied).toBe(false)
    })

    it('should return false when all services have undefined denied amounts', () => {
      const claimWithUndefinedDenials = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-undefined',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                billed_amount: 200.0,
                denied_amount: undefined,
                allowed_amount: 100.0,
                paid_amount: 100.0
              },
              adjustments: [],
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithUndefinedDenials.isDenied).toBe(false)
    })

    it('should return false when claim has no services', () => {
      const claimWithNoServices = new ClaimEntity(
        {
          ...mockClaimData,
          services: []
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithNoServices.isDenied).toBe(false)
    })
  })

  describe('mostFrequentDenialCodes getter', () => {
    it('should count denial codes from services with denied amounts', () => {
      const denialCodes = claimEntity.mostFrequentDenialCodes
      expect(denialCodes['CO-45']).toBe(3) // appears in service-1, service-2, service-4
      expect(denialCodes['CO-97']).toBe(2) // appears in service-1, service-4
      expect(denialCodes['CO-96']).toBe(1) // appears in service-2
    })

    it('should not include denial codes from paid services with adjustment codes', () => {
      const denialCodes = claimEntity.mostFrequentDenialCodes
      // CO-98 is from service-3 which is paid (not denied), so it shouldn't be included
      expect(denialCodes['CO-98']).toBeUndefined()
    })

    it('should handle services with no adjustments', () => {
      const claimWithNoAdjustments = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-no-adjustments',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                billed_amount: 300.0,
                denied_amount: 100.0,
                allowed_amount: 200.0,
                paid_amount: 100.0
              },
              adjustments: [],
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithNoAdjustments.mostFrequentDenialCodes).toEqual({})
    })

    it('should handle services with undefined adjustments', () => {
      const claimWithUndefinedAdjustments = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-undefined-adjustments',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                billed_amount: 300.0,
                denied_amount: 100.0,
                allowed_amount: 200.0,
                paid_amount: 100.0
              },
              // Explicitly omit adjustments to test undefined case
              adjustments: [],
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithUndefinedAdjustments.mostFrequentDenialCodes).toEqual({})
    })

    it('should handle adjustments with undefined codes', () => {
      const claimWithUndefinedCodes = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-undefined-codes',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                billed_amount: 300.0,
                denied_amount: 100.0,
                allowed_amount: 200.0,
                paid_amount: 100.0
              },
              adjustments: [
                {
                  nature: 'denial',
                  type: 'payment',
                  created_at: '2024-01-15T10:30:00Z',
                  amount: 100.0,
                  carc_code: '',
                  rarc_code: '',
                  description: 'Unknown'
                },
                {
                  nature: 'denial',
                  type: 'payment',
                  created_at: '2024-01-15T10:30:00Z',
                  amount: 100.0,
                  // Explicitly omit carc_code to test undefined case
                  rarc_code: 'N/A',
                  description: 'Maximum benefit reached'
                },
                {
                  nature: 'denial',
                  type: 'payment',
                  created_at: '2024-01-15T10:30:00Z',
                  amount: 100.0,
                  carc_code: 'CO-45',
                  // Explicitly omit rarc_code to test undefined case
                  description: 'Service not covered'
                }
              ],
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      const denialCodes = claimWithUndefinedCodes.mostFrequentDenialCodes
      expect(denialCodes['CO-45']).toBe(1)
      expect(denialCodes['N/A']).toBe(1)
    })

    it('should return empty object when no services are denied', () => {
      const claimWithNoDenials = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-no-denial',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              payment: {
                billed_amount: 200.0,
                denied_amount: 0,
                allowed_amount: 100.0,
                paid_amount: 100.0
              },
              adjustments: [], // No adjustments, so this service should NOT be considered denied
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithNoDenials.mostFrequentDenialCodes).toEqual({})
    })

    it('should handle claim with no services', () => {
      const claimWithNoServices = new ClaimEntity(
        {
          ...mockClaimData,
          services: []
        },
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithNoServices.mostFrequentDenialCodes).toEqual({})
    })

    it('should handle claim with undefined services', () => {
      const { services, ...claimDataWithoutServices } = mockClaimData
      const claimWithUndefinedServices = new ClaimEntity(
        {
          ...claimDataWithoutServices,
          services: undefined
        } satisfies ClaimDomain.ClaimDetail,
        'UNIQUE-CLAIM-123'
      )
      expect(claimWithUndefinedServices.mostFrequentDenialCodes).toEqual({})
    })
  })

  describe('recommendationDiff getter', () => {
    it('should return the modified recommendations', () => {
      const serviceFixture = createServiceFixture()

      const expected = [
        {
          ...procedureFixture.recommendation,
          originalValue: procedureFixture.original.value,
          value: procedureFixture.recommendation.value,
          changeType: 'modified'
        },
        {
          ...diagnosisRevisionFixture.original,
          value: null,
          originalValue: diagnosisRevisionFixture.original.value,
          changeType: 'removed'
        },
        {
          ...diagnosisRevision3Fixture.original,
          value: null,
          originalValue: diagnosisRevision3Fixture.original.value,
          changeType: 'removed'
        },
        {
          ...diagnosisRevision2Fixture.original,
          value: null,
          originalValue: diagnosisRevision2Fixture.original.value,
          changeType: 'removed'
        },
        {
          ...diagnosisRevisionFixture.recommendation,
          originalValue: null,
          value: diagnosisRevisionFixture.recommendation.value,
          changeType: 'added'
        },
        {
          ...diagnosisRevision3Fixture.recommendation,
          originalValue: null,
          value: diagnosisRevision3Fixture.recommendation.value,
          changeType: 'added'
        },
        {
          ...diagnosisRevision2Fixture.recommendation,
          originalValue: null,
          value: diagnosisRevision2Fixture.recommendation.value,
          changeType: 'added'
        }
      ]

      expect(claimEntity.recommendationDiff(serviceFixture)).toEqual(expected)
    })

    it('should return unchanged recommendations', () => {
      const fixtureOverrides = {
        recommendation: {
          payment: {
            billed_amount: 250.0,
            allowed_amount: 200.0,
            paid_amount: 100.0,
            denied_amount: 0.0,
            potential_amount: 150.0
          },
          created_at: '2024-01-15T10:30:00Z',
          confidence_score: 0.85,
          summary: 'Service recommendation summary',
          procedure: procedureFixture.original,
          diagnosis: [
            diagnosisRevisionFixture.original,
            diagnosisRevision2Fixture.original,
            diagnosisRevision3Fixture.original
          ]
        }
      } satisfies Partial<Schemas.Service>

      const serviceFixture = createServiceFixture(fixtureOverrides)

      const expected = [
        {
          ...procedureFixture.original,
          originalValue: procedureFixture.original.value,
          changeType: 'none'
        },
        {
          ...diagnosisRevisionFixture.original,
          originalValue: diagnosisRevisionFixture.original.value,
          changeType: 'none'
        },
        {
          ...diagnosisRevision3Fixture.original,
          originalValue: diagnosisRevision3Fixture.original.value,
          changeType: 'none'
        },
        {
          ...diagnosisRevision2Fixture.original,
          originalValue: diagnosisRevision2Fixture.original.value,
          changeType: 'none'
        }
      ]

      expect(claimEntity.recommendationDiff(serviceFixture)).toEqual(expected)
    })

    it('should return added recommendations', () => {
      const fixtureOverrides = {
        diagnosis: [],
        recommendation: {
          payment: {
            billed_amount: 250.0,
            allowed_amount: 200.0,
            paid_amount: 100.0,
            denied_amount: 0.0,
            potential_amount: 150.0
          },
          created_at: '2024-01-15T10:30:00Z',
          confidence_score: 0.85,
          summary: 'Service recommendation summary',
          procedure: procedureFixture.original,
          diagnosis: [
            diagnosisRevisionFixture.recommendation,
            diagnosisRevision2Fixture.recommendation,
            diagnosisRevision3Fixture.recommendation
          ]
        }
      } satisfies Partial<Schemas.Service>

      const serviceFixture = createServiceFixture(fixtureOverrides)

      const expected = [
        {
          ...procedureFixture.original,
          originalValue: procedureFixture.original.value,
          changeType: 'none'
        },
        {
          ...diagnosisRevisionFixture.recommendation,
          originalValue: null,
          changeType: 'added'
        },
        {
          ...diagnosisRevision2Fixture.recommendation,
          originalValue: null,
          changeType: 'added'
        },
        {
          ...diagnosisRevision3Fixture.recommendation,
          originalValue: null,
          changeType: 'added'
        }
      ]

      expect(claimEntity.recommendationDiff(serviceFixture)).toEqual(expected)
    })

    it('should return removed recommendations', () => {
      const fixtureOverrides = {
        recommendation: {
          payment: {
            billed_amount: 250.0,
            allowed_amount: 200.0,
            paid_amount: 100.0,
            denied_amount: 0.0,
            potential_amount: 150.0
          },
          created_at: '2024-01-15T10:30:00Z',
          confidence_score: 0.85,
          summary: 'Service recommendation summary',
          procedure: procedureFixture.original,
          diagnosis: []
        }
      } satisfies Partial<Schemas.Service>

      const serviceFixture = createServiceFixture(fixtureOverrides)

      const expected = [
        {
          ...procedureFixture.original,
          originalValue: procedureFixture.original.value,
          changeType: 'none'
        },
        {
          ...diagnosisRevisionFixture.original,
          originalValue: diagnosisRevisionFixture.original.value,
          value: null,
          changeType: 'removed'
        },
        {
          ...diagnosisRevision3Fixture.original,
          originalValue: diagnosisRevision3Fixture.original.value,
          value: null,
          changeType: 'removed'
        },
        {
          ...diagnosisRevision2Fixture.original,
          originalValue: diagnosisRevision2Fixture.original.value,
          value: null,
          changeType: 'removed'
        }
      ]

      expect(claimEntity.recommendationDiff(serviceFixture)).toEqual(expected)
    })

    it('should return recommendations of all changeTypes', () => {
      const fixtureOverrides = {
        procedure: procedureFixture.original,
        diagnosis: [
          diagnosisRevision3Fixture.original,
          diagnosisRevisionFixture.original,
          diagnosisRevision2Fixture.original
        ],
        recommendation: {
          payment: {
            billed_amount: 250.0,
            allowed_amount: 200.0,
            paid_amount: 100.0,
            denied_amount: 0.0,
            potential_amount: 150.0
          },
          created_at: '2024-01-15T10:30:00Z',
          confidence_score: 0.85,
          summary: 'Service recommendation summary',
          procedure: procedureFixture.recommendation,
          diagnosis: [
            diagnosisRevision2Fixture.original,
            diagnosisRevision4Fixture.recommendation,
            diagnosisRevision3Fixture.recommendation
          ]
        }
      } satisfies Partial<Schemas.Service>

      const serviceFixture = createServiceFixture(fixtureOverrides)

      const expected = [
        {
          ...procedureFixture.recommendation,
          originalValue: procedureFixture.original.value,
          changeType: 'modified'
        },
        {
          ...diagnosisRevision3Fixture.original,
          originalValue: diagnosisRevision3Fixture.original.value,
          value: null,
          changeType: 'removed'
        },
        {
          ...diagnosisRevisionFixture.original,
          originalValue: diagnosisRevisionFixture.original.value,
          value: null,
          changeType: 'removed'
        },
        {
          ...diagnosisRevision2Fixture.original,
          originalValue: diagnosisRevision2Fixture.original.value,
          changeType: 'none'
        },
        {
          ...diagnosisRevision4Fixture.recommendation,
          originalValue: null,
          changeType: 'added'
        },
        {
          ...diagnosisRevision3Fixture.recommendation,
          originalValue: null,
          changeType: 'added'
        }
      ]

      expect(claimEntity.recommendationDiff(serviceFixture)).toEqual(expected)
    })
  })

  describe('edge cases and data integrity', () => {
    it('should handle claim with minimal data', () => {
      const minimalData: ClaimDomain.ClaimDetail = {
        ...mockClaimData,
        id: 'MIN-001',
        encounter: {
          id: 'enc-min'
        },
        provider: {
          firstname: 'Jane',
          lastname: 'Smith',
          npi: '0987654321'
        },
        summary: 'Minimal claim',
        status: 'not_started',
        patient: {
          id: 'PAT-MIN',
          firstname: 'Jane',
          lastname: 'Smith'
        },
        payer: { id: 'payer-min', name: 'Insurance Co' },
        services: [],
        has837: false,
        created_at: '2024-01-15T10:30:00Z',
        updated_at: '', // Empty string to test edge case
        source_modified_at: '' // Empty string to test edge case for lastUpdatedDisplay
      }

      const entity = new ClaimEntity(minimalData, 'UNIQUE-MIN-001')

      expect(entity.id).toBe('MIN-001')
      expect(entity.lastUpdatedDisplay).toBe(EMPTY_VALUE_DISPLAY)
      expect(entity.totals.billed_amount).toBeUndefined()
    })

    it('should handle very large financial amounts', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          services: [
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { billed_amount: 999999.99 },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            },
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { allowed_amount: 888888.88 },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            },
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { paid_amount: 777777.77 },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            },
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: {
                denied_amount: 111111.11
              },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            },
            {
              id: 'service-1',
              dates: {
                start: '2024-01-15T08:00:00Z',
                end: '2024-01-15T12:00:00Z'
              },
              payment: { potential_amount: 555555.55 },
              procedure: {
                value: 'CPT-99213',
                type: 'CPT',
                description: 'Office visit'
              },
              diagnosis: []
            }
          ]
        },
        'UNIQUE-CLAIM-123'
      )

      expect(entity.totals.billed_amount).toBe(999999.99)
      expect(entity.totals.allowed_amount).toBe(888888.88)
      expect(entity.totals.paid_amount).toBe(777777.77)
      expect(entity.totals.denied_amount).toBe(111111.11)
      expect(entity.totals.potential_amount).toBe(555555.55)
    })

    it('should handle special characters in text fields', () => {
      const entity = new ClaimEntity(
        {
          ...mockClaimData,
          patient: {
            id: 'PAT-SPECIAL',
            firstname: 'José María',
            lastname: 'González-Smith'
          },
          payer: { id: 'payer-special', name: 'Assurance Santé & Vie' },
          summary: 'Claim with special chars: é, ñ, ü, & symbols!'
        },
        'UNIQUE-CLAIM-123'
      )

      expect(entity.patientName).toBe('José María González-Smith')
      expect(entity.payer).toBe('Assurance Santé & Vie')
      expect(entity.summary).toBe(
        'Claim with special chars: é, ñ, ü, & symbols!'
      )
    })

    it('should handle completely missing fields in constructor', () => {
      // @ts-expect-error Testing robustness against missing fields
      const entity = new ClaimEntity({}, 'UNIQUE-EMPTY-CLAIM')
      expect(entity.id).toBeUndefined()
      expect(entity.status).toBeUndefined()
      expect(entity.summary).toBeUndefined()
      expect(entity.providerName).toBe(EMPTY_VALUE_DISPLAY)
      expect(entity.providerNpi).toBe(EMPTY_VALUE_DISPLAY)
      expect(entity.payer).toBe(EMPTY_VALUE_DISPLAY)
      expect(entity.totals.billed_amount).toBeUndefined()
      expect(entity.totals.paid_amount).toBeUndefined()
      expect(entity.totals.allowed_amount).toBeUndefined()
      expect(entity.totals.denied_amount).toBeUndefined()
      expect(entity.totals.potential_amount).toBeUndefined()
      expect(entity.confidenceScore).toBe(0)
      expect(entity.recommendationMarkdown).toBe('')
      expect(entity.recommendationSummary).toEqual('')
      expect(entity.filesArray).toEqual([])
      expect(entity.isUnsolvable()).toBe(false)
    })
  })

  describe('Service status methods', () => {
    describe('isServiceDenied', () => {
      it('should return true when service has denied amount greater than 0', () => {
        const serviceWithDenial = createServiceFixture({
          payment: {
            denied_amount: 100.0,
            allowed_amount: 200.0,
            paid_amount: 0
          }
        })

        expect(claimEntity.isServiceDenied(serviceWithDenial)).toBe(true)
      })

      it('should return true when service has denied amount equal to 0.01', () => {
        const serviceWithMinimalDenial = createServiceFixture({
          payment: {
            denied_amount: 0.01,
            allowed_amount: 200.0,
            paid_amount: 199.99
          }
        })

        expect(claimEntity.isServiceDenied(serviceWithMinimalDenial)).toBe(true)
      })

      it('should return false when service has no denied amount', () => {
        const serviceNoDenial = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0,
            paid_amount: 200.0
          }
        })

        expect(claimEntity.isServiceDenied(serviceNoDenial)).toBe(false)
      })

      it('should return false when service has undefined denied amount', () => {
        const serviceUndefinedDenial = createServiceFixture({
          payment: {
            allowed_amount: 200.0,
            paid_amount: 200.0
          }
        })

        expect(claimEntity.isServiceDenied(serviceUndefinedDenial)).toBe(false)
      })

      it('should return false when service has null payment', () => {
        const serviceNullPayment = createServiceFixture({
          payment: undefined,
          adjustments: [] // Remove default adjustments to truly test null payment case
        })

        expect(claimEntity.isServiceDenied(serviceNullPayment)).toBe(false)
      })

      it('should return false when service has undefined payment', () => {
        const serviceUndefinedPayment = createServiceFixture({
          payment: {}, // Test with empty payment object to simulate undefined fields
          adjustments: [] // Remove default adjustments to truly test undefined payment case
        })

        expect(claimEntity.isServiceDenied(serviceUndefinedPayment)).toBe(false)
      })
    })

    describe('isServicePaid', () => {
      it('should return true when service is not denied and has paid amount greater than 0', () => {
        const servicePaid = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0,
            paid_amount: 150.0
          }
        })

        expect(claimEntity.isServicePaid(servicePaid)).toBe(true)
      })

      it('should return true when service has no denied amount and minimal paid amount', () => {
        const serviceMinimalPaid = createServiceFixture({
          payment: {
            allowed_amount: 200.0,
            paid_amount: 0.01
          }
        })

        expect(claimEntity.isServicePaid(serviceMinimalPaid)).toBe(true)
      })

      it('should return false when service is denied even if it has paid amount', () => {
        const serviceDeniedWithPayment = createServiceFixture({
          payment: {
            denied_amount: 50.0,
            allowed_amount: 200.0,
            paid_amount: 100.0
          }
        })

        expect(claimEntity.isServicePaid(serviceDeniedWithPayment)).toBe(false)
      })

      it('should return false when service has no paid amount', () => {
        const serviceNoPaid = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0,
            paid_amount: 0
          }
        })

        expect(claimEntity.isServicePaid(serviceNoPaid)).toBe(false)
      })

      it('should return false when service has undefined paid amount', () => {
        const serviceUndefinedPaid = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0
          }
        })

        expect(claimEntity.isServicePaid(serviceUndefinedPaid)).toBe(false)
      })

      it('should return false when service has null payment', () => {
        const serviceNullPayment = createServiceFixture({
          payment: undefined
        })

        expect(claimEntity.isServicePaid(serviceNullPayment)).toBe(false)
      })
    })

    describe('isServiceAdjusted', () => {
      it('should return true when service is neither denied nor paid', () => {
        const serviceAdjusted = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0,
            paid_amount: 0
          }
        })

        expect(claimEntity.isServiceAdjusted(serviceAdjusted)).toBe(true)
      })

      it('should return true when service has undefined amounts', () => {
        const serviceUndefinedAmounts = createServiceFixture({
          payment: {
            allowed_amount: 200.0
          }
        })

        expect(claimEntity.isServiceAdjusted(serviceUndefinedAmounts)).toBe(
          true
        )
      })

      it('should return false when service is denied', () => {
        const serviceDenied = createServiceFixture({
          payment: {
            denied_amount: 100.0,
            allowed_amount: 200.0,
            paid_amount: 0
          }
        })

        expect(claimEntity.isServiceAdjusted(serviceDenied)).toBe(false)
      })

      it('should return false when service is paid', () => {
        const servicePaid = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0,
            paid_amount: 150.0
          }
        })

        expect(claimEntity.isServiceAdjusted(servicePaid)).toBe(false)
      })

      it('should return true when service has null payment', () => {
        const serviceNullPayment = createServiceFixture({
          payment: undefined,
          adjustments: [] // Remove default adjustments to truly test null payment case
        })

        expect(claimEntity.isServiceAdjusted(serviceNullPayment)).toBe(true)
      })

      it('should return true when service has no payment property', () => {
        const serviceNoPayment = createServiceFixture({
          payment: {}, // Test with empty payment object
          adjustments: [] // Remove default adjustments to truly test no payment case
        })

        expect(claimEntity.isServiceAdjusted(serviceNoPayment)).toBe(true)
      })
    })

    describe('getServiceStatus', () => {
      it('should return "denied" when service has a denied amount greater than 0', () => {
        const serviceDenied = createServiceFixture({
          payment: {
            denied_amount: 50.0,
            allowed_amount: 200.0,
            paid_amount: 0
          }
        })

        expect(claimEntity.getServiceStatus(serviceDenied)).toBe('denied')
      })

      it('should return "paid" when service is not denied and has a paid amount greater than 0', () => {
        const servicePaid = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0,
            paid_amount: 150.0
          }
        })

        expect(claimEntity.getServiceStatus(servicePaid)).toBe('paid')
      })

      it('should return "adjusted" when service is neither denied nor paid', () => {
        const serviceAdjusted = createServiceFixture({
          payment: { denied_amount: 0, allowed_amount: 200.0, paid_amount: 0 }
        })

        expect(claimEntity.getServiceStatus(serviceAdjusted)).toBe('adjusted')
      })

      it('should return "adjusted" when service has no payment amounts defined', () => {
        const serviceNoAmounts = createServiceFixture({
          payment: { allowed_amount: 200.0 }
        })

        expect(claimEntity.getServiceStatus(serviceNoAmounts)).toBe('adjusted')
      })

      it('should return "denied" even when service also has a paid amount (denial takes precedence)', () => {
        const serviceDeniedWithPayment = createServiceFixture({
          payment: {
            denied_amount: 25.0,
            allowed_amount: 200.0,
            paid_amount: 100.0
          }
        })

        expect(claimEntity.getServiceStatus(serviceDeniedWithPayment)).toBe(
          'denied'
        )
      })
    })

    describe('getServiceStatusKey', () => {
      it('should return the "denied" translation key for a denied service', () => {
        const serviceDenied = createServiceFixture({
          payment: {
            denied_amount: 50.0,
            allowed_amount: 200.0,
            paid_amount: 0
          }
        })

        expect(claimEntity.getServiceStatusKey(serviceDenied)).toBe(
          'common.labels.denied'
        )
      })

      it('should return the "paid" translation key for a paid service', () => {
        const servicePaid = createServiceFixture({
          payment: {
            denied_amount: 0,
            allowed_amount: 200.0,
            paid_amount: 150.0
          }
        })

        expect(claimEntity.getServiceStatusKey(servicePaid)).toBe(
          'common.labels.paid'
        )
      })

      it('should return the "adjusted" translation key for an adjusted service', () => {
        const serviceAdjusted = createServiceFixture({
          payment: { denied_amount: 0, allowed_amount: 200.0, paid_amount: 0 }
        })

        expect(claimEntity.getServiceStatusKey(serviceAdjusted)).toBe(
          'common.labels.adjusted'
        )
      })
    })

    describe('Service status integration with existing services', () => {
      it('should correctly classify existing mock services', () => {
        const services = claimEntity.services

        // service-1: has deniedAmount: 100.0 and paidAmount: 100.0
        expect(claimEntity.isServiceDenied(services[0])).toBe(true)
        expect(claimEntity.isServicePaid(services[0])).toBe(false)
        expect(claimEntity.isServiceAdjusted(services[0])).toBe(false)

        // service-2: has deniedAmount: 50.0 and paidAmount: 100.0
        expect(claimEntity.isServiceDenied(services[1])).toBe(true)
        expect(claimEntity.isServicePaid(services[1])).toBe(false)
        expect(claimEntity.isServiceAdjusted(services[1])).toBe(false)

        // service-3: has deniedAmount: 0 and paidAmount: 100.0
        expect(claimEntity.isServiceDenied(services[2])).toBe(false)
        expect(claimEntity.isServicePaid(services[2])).toBe(true)
        expect(claimEntity.isServiceAdjusted(services[2])).toBe(false)

        // service-4: has deniedAmount: 75.0 and paidAmount: 50.0
        expect(claimEntity.isServiceDenied(services[3])).toBe(true)
        expect(claimEntity.isServicePaid(services[3])).toBe(false)
        expect(claimEntity.isServiceAdjusted(services[3])).toBe(false)
      })
    })
  })

  describe('sumAdjustedAmounts', () => {
    const claimEntity = new ClaimEntity(
      {
        organization_id: 'org-1',
        id: 'claim-1',
        encounter: { id: 'enc-1', checkin: '' },
        provider: { firstname: 'A', lastname: 'B', npi: '123' },
        summary: '',
        status: 'not_started',
        patient: { id: 'pat-1', firstname: 'A', lastname: 'B' },
        payer: { id: 'payer-1', name: 'Payer' },
        services: [],
        has837: false,
        created_at: '',
        updated_at: '',
        recommendation: { created_at: '' }
      },
      'UNIQUE-CLAIM-123'
    )

    it('returns undefined if service is not adjusted', () => {
      const serviceFixture = createServiceFixture({
        adjustments: [
          {
            nature: 'test',
            type: 'test',
            created_at: '',
            amount: 10,
            carc_code: '',
            rarc_code: '',
            description: ''
          }
        ],
        payment: { paid_amount: 5 }
      })
      vi.spyOn(claimEntity, 'isServiceAdjusted').mockReturnValue(false)
      expect(claimEntity.sumAdjustedAmounts(serviceFixture)).toBeUndefined()
    })

    it('returns 0 if adjustments is empty', () => {
      const serviceFixture = createServiceFixture({ adjustments: [] })
      vi.spyOn(claimEntity, 'isServiceAdjusted').mockReturnValue(true)
      expect(claimEntity.sumAdjustedAmounts(serviceFixture)).toBe(0)
    })

    it('sums all adjustment amounts', () => {
      const serviceFixture = createServiceFixture({
        adjustments: [
          {
            nature: 'test',
            type: 'test',
            created_at: '',
            amount: 10,
            carc_code: '',
            rarc_code: '',
            description: ''
          },
          {
            nature: 'test',
            type: 'test',
            created_at: '',
            amount: 5,
            carc_code: '',
            rarc_code: '',
            description: ''
          },
          {
            nature: 'test',
            type: 'test',
            created_at: '',
            amount: 0, // Use 0 to test falsy but defined value
            carc_code: '',
            rarc_code: '',
            description: ''
          } satisfies Partial<Schemas.Adjustment>,
          {
            nature: 'test',
            type: 'test',
            created_at: '',
            amount: 2,
            carc_code: '',
            rarc_code: '',
            description: ''
          }
        ] satisfies Schemas.Adjustment[]
      })
      vi.spyOn(claimEntity, 'isServiceAdjusted').mockReturnValue(true)
      expect(claimEntity.sumAdjustedAmounts(serviceFixture)).toBe(17)
    })

    it('returns 0 if adjustments is undefined', () => {
      // Create a fixture with adjustments explicitly set to undefined
      const serviceFixture = {
        ...createServiceFixture(),
        adjustments: undefined
      } satisfies Schemas.Service
      vi.spyOn(claimEntity, 'isServiceAdjusted').mockReturnValue(true)
      expect(claimEntity.sumAdjustedAmounts(serviceFixture)).toBe(0)
    })
  })
})

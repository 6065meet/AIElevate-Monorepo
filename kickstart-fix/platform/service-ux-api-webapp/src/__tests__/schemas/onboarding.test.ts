import { z } from 'zod'
import {
  type OnboardingStep,
  type OnboardingStepEnum,
  OnboardingStepSchema,
  type OnboardingSteps,
  type OnboardingStepsRequest,
  OnboardingStepsRequestSchema,
  type OnboardingStepsResponse,
  OnboardingStepsResponseSchema,
  OnboardingStepsSchema
} from '../../schemas/onboarding'

describe('OnboardingSchemas', () => {
  describe('OnboardingStepSchema', () => {
    it('should validate a valid onboarding step', () => {
      const validStep = {
        step: 'magiclink',
        completed: true
      }

      const result = OnboardingStepSchema.parse(validStep)
      expect(result).toEqual(validStep)
    })

    it('should validate all valid step types', () => {
      const validSteps = [
        'magiclink',
        'security_settings',
        'create_organization'
      ]

      validSteps.forEach(step => {
        const validStepData = {
          step,
          completed: false
        }

        const result = OnboardingStepSchema.parse(validStepData)
        expect(result).toEqual(validStepData)
      })
    })

    it('should reject invalid step types', () => {
      const invalidStep = {
        step: 'invalid_step',
        completed: true
      }

      expect(() => OnboardingStepSchema.parse(invalidStep)).toThrow()
    })

    it('should reject missing step field', () => {
      const invalidStep = {
        completed: true
      }

      expect(() => OnboardingStepSchema.parse(invalidStep)).toThrow()
    })

    it('should reject missing completed field', () => {
      const invalidStep = {
        step: 'magiclink'
      }

      expect(() => OnboardingStepSchema.parse(invalidStep)).toThrow()
    })

    it('should reject non-boolean completed field', () => {
      const invalidStep = {
        step: 'magiclink',
        completed: 'true'
      }

      expect(() => OnboardingStepSchema.parse(invalidStep)).toThrow()
    })

    it('should have correct TypeScript type', () => {
      const step: OnboardingStep = {
        step: 'security_settings',
        completed: false
      }

      // This should compile without errors
      expect(step.step).toBe('security_settings')
      expect(step.completed).toBe(false)
    })
  })

  describe('OnboardingStepsSchema', () => {
    it('should validate valid onboarding steps with required fields', () => {
      const validSteps = {
        steps: [
          { step: 'magiclink', completed: true },
          { step: 'security_settings', completed: false },
          { step: 'create_organization', completed: false }
        ]
      }

      const result = OnboardingStepsSchema.parse(validSteps)
      expect(result).toEqual(validSteps)
    })

    it('should validate with optional datetime fields', () => {
      const validStepsWithDates = {
        steps: [{ step: 'magiclink', completed: true }],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T01:00:00.000Z'
      }

      const result = OnboardingStepsSchema.parse(validStepsWithDates)
      expect(result).toEqual(validStepsWithDates)
    })

    it('should validate empty steps array', () => {
      const validEmptySteps = {
        steps: []
      }

      const result = OnboardingStepsSchema.parse(validEmptySteps)
      expect(result).toEqual(validEmptySteps)
    })

    it('should reject missing steps field', () => {
      const invalidSteps = {}

      expect(() => OnboardingStepsSchema.parse(invalidSteps)).toThrow()
    })

    it('should reject non-array steps field', () => {
      const invalidSteps = {
        steps: 'not-an-array'
      }

      expect(() => OnboardingStepsSchema.parse(invalidSteps)).toThrow()
    })

    it('should reject invalid datetime format in createdAt', () => {
      const invalidSteps = {
        steps: [{ step: 'magiclink', completed: true }],
        createdAt: 'invalid-date'
      }

      expect(() => OnboardingStepsSchema.parse(invalidSteps)).toThrow()
    })

    it('should reject invalid datetime format in updatedAt', () => {
      const invalidSteps = {
        steps: [{ step: 'magiclink', completed: true }],
        updatedAt: 'invalid-date'
      }

      expect(() => OnboardingStepsSchema.parse(invalidSteps)).toThrow()
    })

    it('should have correct TypeScript type', () => {
      const onboardingSteps: OnboardingSteps = {
        steps: [
          { step: 'magiclink', completed: true },
          { step: 'security_settings', completed: false }
        ],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T01:00:00.000Z'
      }

      // This should compile without errors
      expect(onboardingSteps.steps).toHaveLength(2)
      expect(onboardingSteps.createdAt).toBe('2023-01-01T00:00:00.000Z')
    })
  })

  describe('OnboardingStepsRequestSchema', () => {
    it('should be identical to OnboardingStepsSchema', () => {
      const validRequest = {
        steps: [
          { step: 'magiclink', completed: true },
          { step: 'security_settings', completed: false }
        ],
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T01:00:00.000Z'
      }

      const result = OnboardingStepsRequestSchema.parse(validRequest)
      expect(result).toEqual(validRequest)
    })

    it('should have correct TypeScript type', () => {
      const request: OnboardingStepsRequest = {
        steps: [{ step: 'create_organization', completed: true }]
      }

      // This should compile without errors
      expect(request.steps).toHaveLength(1)
    })
  })

  describe('OnboardingStepsResponseSchema', () => {
    it('should validate response with optional id field', () => {
      const validResponse = {
        steps: [{ step: 'magiclink', completed: true }],
        id: 'doc-id-123',
        createdAt: '2023-01-01T00:00:00.000Z',
        updatedAt: '2023-01-01T01:00:00.000Z'
      }

      const result = OnboardingStepsResponseSchema.parse(validResponse)
      expect(result).toEqual(validResponse)
    })

    it('should validate response without id field', () => {
      const validResponse = {
        steps: [{ step: 'security_settings', completed: false }]
      }

      const result = OnboardingStepsResponseSchema.parse(validResponse)
      expect(result).toEqual(validResponse)
    })

    it('should reject non-string id field', () => {
      const invalidResponse = {
        steps: [{ step: 'magiclink', completed: true }],
        id: 123
      }

      expect(() =>
        OnboardingStepsResponseSchema.parse(invalidResponse)
      ).toThrow()
    })

    it('should have correct TypeScript type', () => {
      const response: OnboardingStepsResponse = {
        steps: [{ step: 'magiclink', completed: true }],
        id: 'optional-id'
      }

      // This should compile without errors
      expect(response.steps).toHaveLength(1)
      expect(response.id).toBe('optional-id')
    })

    it('should allow response without id in TypeScript', () => {
      const response: OnboardingStepsResponse = {
        steps: [{ step: 'create_organization', completed: false }]
      }

      // This should compile without errors
      expect(response.steps).toHaveLength(1)
      expect(response.id).toBeUndefined()
    })
  })

  describe('OnboardingStepEnum type', () => {
    it('should allow all valid step values', () => {
      const validSteps: OnboardingStepEnum[] = [
        'magiclink',
        'security_settings',
        'create_organization'
      ]

      // This should compile without errors
      expect(validSteps).toHaveLength(3)
      expect(validSteps).toContain('magiclink')
      expect(validSteps).toContain('security_settings')
      expect(validSteps).toContain('create_organization')
    })
  })

  describe('Schema validation edge cases', () => {
    it('should handle multiple validation errors', () => {
      const invalidData = {
        steps: [
          { step: 'invalid_step', completed: 'not-boolean' },
          { step: 'magiclink' } // missing completed
        ],
        createdAt: 'invalid-date'
      }

      expect(() => OnboardingStepsSchema.parse(invalidData)).toThrow(z.ZodError)
    })

    it('should validate complex nested structure', () => {
      const complexValid = {
        steps: [
          { step: 'magiclink', completed: true },
          { step: 'security_settings', completed: false },
          { step: 'create_organization', completed: true }
        ],
        createdAt: '2023-12-25T10:30:45.123Z',
        updatedAt: '2024-01-15T14:22:33.456Z'
      }

      const result = OnboardingStepsSchema.parse(complexValid)
      expect(result).toEqual(complexValid)
      expect(result.steps).toHaveLength(3)
      expect(result.steps[0].completed).toBe(true)
      expect(result.steps[1].completed).toBe(false)
      expect(result.steps[2].completed).toBe(true)
    })
  })
})

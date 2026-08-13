import type { Schemas } from '@/library-common-resources/schemas'

/**
 * Service fixture for testing purposes
 * Follows the Service schema structure with all required fields
 */

export const procedureFixture: Record<string, Schemas.Procedure> = {
  original: {
    value: 'CPT-99213',
    type: 'CPT',
    description: 'Office visit - established patient, 20-29 minutes'
  },
  recommendation: {
    value: 'CPT-99214',
    type: 'CPT',
    description: 'Extended office visit - established patient, 30-39 minutes'
  }
}

export const diagnosisRevisionFixture: Record<string, Schemas.Diagnosis> = {
  original: {
    value: 'E11.9',
    type: 'ICD-10-CM',
    description: 'Type 2 diabetes mellitus without complications'
  },
  recommendation: {
    value: 'E11.21',
    type: 'ICD-10-CM',
    description: 'Type 2 diabetes mellitus with diabetic nephropathy'
  }
}

export const diagnosisRevision2Fixture: Record<string, Schemas.Diagnosis> = {
  original: {
    value: 'I10',
    type: 'ICD-10-CM',
    description: 'Essential (primary) hypertension'
  },
  recommendation: {
    value: 'I11',
    type: 'ICD-10-CM',
    description: 'Hypertensive heart and renal disease'
  }
}

export const diagnosisRevision3Fixture: Record<string, Schemas.Diagnosis> = {
  original: {
    value: 'Z51.11',
    type: 'ICD-10-CM',
    description: 'Encounter for antineoplastic chemotherapy'
  },
  recommendation: {
    value: 'M79.3',
    type: 'ICD-10-CM',
    description: 'Panniculitis, unspecified'
  }
}

export const diagnosisRevision4Fixture: Record<string, Schemas.Diagnosis> = {
  original: {
    value: 'F32.9',
    type: 'ICD-10-CM',
    description: 'Major depressive disorder, single episode, unspecified'
  },
  recommendation: {
    value: 'F33.1',
    type: 'ICD-10-CM',
    description: 'Major depressive disorder, recurrent, moderate'
  }
}

export const createServiceFixture = (
  overrides: Partial<Schemas.Service> = {}
): Schemas.Service => {
  const baseService: Schemas.Service = {
    id: 'service-fixture-001',
    dates: {
      start: '2024-01-15T08:00:00Z',
      end: '2024-01-15T12:00:00Z'
    },
    payment: {
      denied_amount: 100.0,
      allowed_amount: 200.0,
      paid_amount: 100.0,
      billed_amount: 250.0,
      potential_amount: 150.0
    },
    procedure: procedureFixture.original,
    diagnosis: [
      diagnosisRevisionFixture.original,
      diagnosisRevision3Fixture.original,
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
        diagnosisRevisionFixture.recommendation,
        diagnosisRevision3Fixture.recommendation,
        diagnosisRevision2Fixture.recommendation
      ]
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
      }
    ]
  }

  return {
    ...baseService,
    ...overrides
  }
}

import type { ClaimDomain } from '@/library-common-resources/validators/domains/Claim'

// Consolidated field configuration for claims
export type FieldType = 'text' | 'number' | 'keyword' | 'date'

interface FieldConfig {
  esField: string // Elasticsearch field name
  type: FieldType // Field data type for query building
  searchable: boolean // Whether the field is searchable
  sortable: boolean // Whether the field is sortable
  filterable?: boolean // Whether the field can be used for filtering
}

/**
 * Single source of truth for all claim field configuration
 * API field name -> Elasticsearch field mapping with properties
 */
export const CLAIM_FIELDS = {
  id: {
    esField: 'id',
    type: 'keyword',
    searchable: true,
    sortable: true,
    filterable: true
  },
  encounterId: {
    esField: 'encounter.id',
    type: 'keyword',
    searchable: true,
    sortable: true,
    filterable: true
  },
  payer: {
    esField: 'payer.name',
    type: 'keyword', // Updated to match ES mapping
    searchable: true,
    sortable: true,
    filterable: true
  },
  patientFirstName: {
    esField: 'patient.firstname',
    type: 'keyword', // Updated to match ES mapping
    searchable: true,
    sortable: true,
    filterable: true
  },
  patientLastName: {
    esField: 'patient.lastname',
    type: 'keyword', // Updated to match ES mapping
    searchable: true,
    sortable: true,
    filterable: true
  },
  patientId: {
    esField: 'patient.id',
    type: 'keyword',
    searchable: true,
    sortable: true,
    filterable: true
  },
  lastUpdated: {
    esField: 'source_modified_at',
    type: 'date',
    searchable: false,
    sortable: true,
    filterable: false // Typically not used for filtering
  },
  claimStatus: {
    esField: 'status',
    type: 'keyword', // Updated to match ES mapping
    searchable: true,
    sortable: true,
    filterable: true
  },
  potentialAmount: {
    esField: 'service_totals.potential_amount',
    type: 'number',
    searchable: false,
    sortable: true,
    filterable: true
  },
  denialCodes: {
    esField: 'services.adjustments.carc_code',
    type: 'keyword',
    searchable: true,
    sortable: false,
    filterable: true
  }
} as const satisfies Record<string, FieldConfig>

// Derived computed values - calculated once
export const ES_FIELDS: Array<keyof ClaimDomain.ClaimSummary> = [
  'id',
  'organization_id',
  'encounter',
  'payer',
  'patient',
  'source_modified_at',
  'service_totals',
  'status',
  'recommendation',
  'services'
]
export const SEARCHABLE_FIELDS = Object.entries(CLAIM_FIELDS).filter(
  ([, f]) => f.searchable
)
export const SORTABLE_FIELDS = Object.entries(CLAIM_FIELDS).filter(
  ([, f]) => f.sortable
)
export const FILTERABLE_FIELDS = Object.entries(CLAIM_FIELDS).filter(
  ([, f]) => f.filterable
)
// Type helpers
export type ClaimApiField = keyof typeof CLAIM_FIELDS

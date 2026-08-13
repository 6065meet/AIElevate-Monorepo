import { describe, expect, it } from 'vitest'
import {
  ClaimsV2FieldMapping,
  ClaimsV2GetListParamsSchema,
  ClaimsV2GetListResponseSchema,
  ClaimsV2PresetTagSchema
} from './ClaimsV2List'

describe('ClaimsV2List validators', () => {
  it('maps the dateOfService column to the encounter.checkin field', () => {
    expect(ClaimsV2FieldMapping.columnIdToField.dateOfService).toBe(
      'encounter.checkin'
    )
  })

  it('maps the patientName column to the stored patient_name_full field', () => {
    expect(ClaimsV2FieldMapping.columnIdToField.patientName).toBe(
      'patient_name_full'
    )
  })

  it('maps the deniedServicesCount column to the denied_services_count field', () => {
    expect(ClaimsV2FieldMapping.columnIdToField.deniedServicesCount).toBe(
      'denied_services_count'
    )
  })

  it('maps the servicesCount column to the services_count field', () => {
    expect(ClaimsV2FieldMapping.columnIdToField.servicesCount).toBe(
      'services_count'
    )
  })

  it('maps the sourceModifiedAt column to the source_modified_at field', () => {
    expect(ClaimsV2FieldMapping.columnIdToField.sourceModifiedAt).toBe(
      'source_modified_at'
    )
  })

  it('maps the appealStatus column to the appeal_status_computed runtime field (not the internal status field)', () => {
    expect(ClaimsV2FieldMapping.columnIdToField.appealStatus).toBe(
      'appeal_status_computed'
    )
  })

  it('accepts appeal_status_computed as a request filter and sort field', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      filter: ['appeal_status_computed:eq:created'],
      sort: 'appeal_status_computed:asc'
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts appealStatus as a request sort alias', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: 'appealStatus:asc'
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts the computed appeal-deadline runtime field as a request filter field', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      filter: ['appeal_deadline_computed:gte:2026-04-15']
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts denied_services_count as a request filter field', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      filter: ['denied_services_count:gte:4']
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts services_count as a request filter field', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      filter: ['services_count:gte:4']
    })

    expect(parsed.success).toBe(true)
  })

  it('exposes the preset tags enum values', () => {
    expect(ClaimsV2PresetTagSchema.options).toEqual([
      'not_started',
      'in_progress',
      'submitted',
      'needs_review',
      'pending_records',
      'medical_necessity',
      'coding_error',
      'authorization_issue',
      'urgent'
    ])
  })

  it('accepts encounterId as a request sort alias', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['encounterId', 'asc']]
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts daysUntilDue as a request sort alias', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['daysUntilDue', 'asc']]
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts deniedServicesCount as a request sort alias', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['deniedServicesCount', 'asc']]
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts servicesCount as a request sort alias', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['servicesCount', 'asc']]
    })

    expect(parsed.success).toBe(true)
  })

  it('rejects service_totals.denied_amount as a request sort alias', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['service_totals.denied_amount', 'asc']]
    })

    expect(parsed.success).toBe(false)
  })

  it('accepts date_of_service as a request sort field', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['date_of_service', 'asc']]
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts sourceModifiedAt as a request sort field alias', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['sourceModifiedAt', 'asc']]
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts encounter.checkin as a request sort field', () => {
    const parsed = ClaimsV2GetListParamsSchema.safeParse({
      type: 'offset',
      page: 1,
      size: 25,
      sort: [['encounter.checkin', 'asc']]
    })

    expect(parsed.success).toBe(true)
  })

  it('accepts encounter.id in response metadata sort for distinct queries', () => {
    const parsed = ClaimsV2GetListResponseSchema.parse({
      data: [],
      distinctData: [{ 'encounter.id': 'encounter-1' }],
      metadata: {
        sort: [['encounter.id', 'asc']],
        filter: [],
        filterOr: []
      }
    })

    expect(parsed.metadata.sort).toEqual([['encounter.id', 'asc']])
  })
})

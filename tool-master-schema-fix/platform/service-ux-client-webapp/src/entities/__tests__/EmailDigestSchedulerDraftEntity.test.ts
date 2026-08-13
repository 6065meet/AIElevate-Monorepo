import { describe, expect, it } from 'vitest'
import { EmailDigestSchedulerDraftEntity } from '@/src/entities/EmailDigestSchedulerDraftEntity'

const BASE_INPUT = {
  description: ' Quarter Digest ',
  emailTitle: ' Subject ',
  recipients: ['a@example.com'],
  startOn: '2026-01-01T13:00:00.000Z',
  timezone: 'America/New_York',
  frequency: 'daily' as const,
  status: 'active' as const,
  organizationIds: ['org-1'],
  customDays: [],
  customInterval: 1,
  customUnit: 'week' as const,
  customMonthlyPattern: 'dayOfMonth' as const
}

describe('EmailDigestSchedulerDraftEntity', () => {
  it('maps and trims create payload fields', () => {
    const entity = new EmailDigestSchedulerDraftEntity(BASE_INPUT)

    expect(entity.createPayload).toMatchObject({
      description: 'Quarter Digest',
      email_title: 'Subject',
      recipients: ['a@example.com'],
      start_on: '2026-01-01T13:00:00.000Z',
      timezone: 'America/New_York',
      frequency: 'daily',
      status: 'active',
      organization_ids: ['org-1']
    })
  })

  it('includes week-based custom fields for custom frequency', () => {
    const entity = new EmailDigestSchedulerDraftEntity({
      ...BASE_INPUT,
      frequency: 'custom',
      customUnit: 'week',
      customInterval: 2,
      customDays: [1, 3]
    })

    expect(entity.createPayload).toMatchObject({
      frequency: 'custom',
      custom_unit: 'week',
      custom_interval: 2,
      custom_days: [1, 3]
    })
    expect(entity.createPayload.custom_monthly_pattern).toBeUndefined()
  })

  it('includes month-based custom fields for custom frequency', () => {
    const entity = new EmailDigestSchedulerDraftEntity({
      ...BASE_INPUT,
      frequency: 'custom',
      customUnit: 'month',
      customInterval: 3,
      customMonthlyPattern: 'dayOfWeek'
    })

    expect(entity.updatePayload).toMatchObject({
      frequency: 'custom',
      custom_unit: 'month',
      custom_interval: 3,
      custom_monthly_pattern: 'dayOfWeek'
    })
    expect(entity.updatePayload.custom_days).toBeUndefined()
  })

  it('throws when payload violates backend schema', () => {
    const entity = new EmailDigestSchedulerDraftEntity({
      ...BASE_INPUT,
      recipients: ['not-an-email']
    })

    expect(() => entity.createPayload).toThrow()
  })
})

import { describe, expect, it } from 'vitest'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'

const BASE_SCHEDULER: EmailDigestDomain.EmailDigestSchedulers = {
  id: 'sched-1',
  description: 'Test Digest',
  email_title: 'Your Digest',
  recipients: ['a@example.com'],
  start_on: '2025-01-01T00:00:00Z',
  frequency: 'daily',
  status: 'active'
}

describe('EmailDigestSchedulerEntity', () => {
  describe('displayStatus', () => {
    it('returns status as-is when last_report_results is undefined', () => {
      const entity = new EmailDigestSchedulerEntity(BASE_SCHEDULER)
      expect(entity.displayStatus).toBe('active')
    })

    it('returns status as-is when last_report_results status is success', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        last_report_results: { status: 'success' }
      })
      expect(entity.displayStatus).toBe('active')
    })

    it('returns error when last_report_results status is failure', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        last_report_results: { status: 'failure' }
      })
      expect(entity.displayStatus).toBe('error')
    })

    it('returns error when last_report_results status is partial_success', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        last_report_results: { status: 'partial_success' }
      })
      expect(entity.displayStatus).toBe('error')
    })

    it('returns error when scheduler status is already error and no delivery status', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        status: 'error'
      })
      expect(entity.displayStatus).toBe('error')
    })

    it('returns inactive when scheduler is inactive regardless of last_report_results status success', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        status: 'inactive',
        last_report_results: { status: 'success' }
      })
      expect(entity.displayStatus).toBe('inactive')
    })

    it('returns error when scheduler is inactive but last delivery failed', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        status: 'inactive',
        last_report_results: { status: 'failure' }
      })
      expect(entity.displayStatus).toBe('error')
    })
  })

  describe('nextSendDateTimeDisplay', () => {
    it('falls back to UTC when timezone is missing for legacy schedulers', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        next_send_date: '2026-05-05T05:30:00.000Z'
      })

      expect(entity.nextSendDateTimeDisplay).toBe(
        'Tue, May 5, 2026 at 5:30 AM UTC'
      )
    })
  })
})

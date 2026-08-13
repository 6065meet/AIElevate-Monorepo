import { describe, expect, it } from 'vitest'
import type { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'

const BASE_SCHEDULER: EmailDigestDomain.EmailDigestSchedulers = {
  id: 'sched-1',
  title: 'Test Digest',
  email_subject: 'Your Digest',
  recipients: ['a@example.com'],
  start_on: '2025-01-01T00:00:00Z',
  frequency: 'daily',
  status: 'active',
  crontab: '0 8 * * *'
}

describe('EmailDigestSchedulerEntity', () => {
  describe('displayStatus', () => {
    it('returns status as-is when last_delivery_status is undefined', () => {
      const entity = new EmailDigestSchedulerEntity(BASE_SCHEDULER)
      expect(entity.displayStatus).toBe('active')
    })

    it('returns status as-is when last_delivery_status is success', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        last_delivery_status: 'success'
      })
      expect(entity.displayStatus).toBe('active')
    })

    it('returns error when last_delivery_status is failure', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        last_delivery_status: 'failure'
      })
      expect(entity.displayStatus).toBe('error')
    })

    it('returns error when last_delivery_status is partial_success', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        last_delivery_status: 'partial_success'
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

    it('returns inactive when scheduler is inactive regardless of last_delivery_status success', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        status: 'inactive',
        last_delivery_status: 'success'
      })
      expect(entity.displayStatus).toBe('inactive')
    })

    it('returns error when scheduler is inactive but last delivery failed', () => {
      const entity = new EmailDigestSchedulerEntity({
        ...BASE_SCHEDULER,
        status: 'inactive',
        last_delivery_status: 'failure'
      })
      expect(entity.displayStatus).toBe('error')
    })
  })
})

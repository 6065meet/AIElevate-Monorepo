import { describe, expect, it } from 'vitest'
import type { EmailDigestDomain } from '..'
import {
  EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUSES,
  getEmailDigestSchedulerDisplayStatus,
  isEmailDigestSchedulerInErrorState,
  shouldHideEmailDigestSchedulerNextSendDate
} from '../schedulerStatus'

const BASE_SCHEDULER: EmailDigestDomain.EmailDigestSchedulers = {
  id: 'sched-1',
  description: 'Digest',
  email_title: 'Digest',
  recipients: ['a@example.com'],
  start_on: '2026-04-01T00:00:00Z',
  frequency: 'daily',
  status: 'active'
}

describe('schedulerStatus helpers', () => {
  it('contains expected delivery statuses that surface as effective error', () => {
    expect(EMAIL_DIGEST_SCHEDULER_DELIVERY_ERROR_STATUSES).toEqual([
      'failure',
      'partial_success'
    ])
  })

  it('returns true when scheduler status is error', () => {
    expect(
      isEmailDigestSchedulerInErrorState({
        ...BASE_SCHEDULER,
        status: 'error'
      })
    ).toBe(true)
  })

  it('returns true when last delivery is failure', () => {
    expect(
      isEmailDigestSchedulerInErrorState({
        ...BASE_SCHEDULER,
        last_report_results: { status: 'failure' }
      })
    ).toBe(true)
  })

  it('returns false for active scheduler with successful delivery', () => {
    expect(
      isEmailDigestSchedulerInErrorState({
        ...BASE_SCHEDULER,
        last_report_results: { status: 'success' }
      })
    ).toBe(false)
  })

  it('returns inactive display status when scheduler is inactive and delivery is successful', () => {
    expect(
      getEmailDigestSchedulerDisplayStatus({
        ...BASE_SCHEDULER,
        status: 'inactive',
        last_report_results: { status: 'success' }
      })
    ).toBe('inactive')
  })

  it('returns error display status when inactive scheduler has failed delivery', () => {
    expect(
      getEmailDigestSchedulerDisplayStatus({
        ...BASE_SCHEDULER,
        status: 'inactive',
        last_report_results: { status: 'partial_success' }
      })
    ).toBe('error')
  })

  it('hides next send date for inactive schedulers', () => {
    expect(
      shouldHideEmailDigestSchedulerNextSendDate({
        ...BASE_SCHEDULER,
        status: 'inactive'
      })
    ).toBe(true)
  })

  it('hides next send date for active schedulers in effective error state', () => {
    expect(
      shouldHideEmailDigestSchedulerNextSendDate({
        ...BASE_SCHEDULER,
        last_report_results: { status: 'failure' }
      })
    ).toBe(true)
  })

  it('does not hide next send date for active, healthy schedulers', () => {
    expect(
      shouldHideEmailDigestSchedulerNextSendDate({
        ...BASE_SCHEDULER,
        last_report_results: { status: 'success' }
      })
    ).toBe(false)
  })
})

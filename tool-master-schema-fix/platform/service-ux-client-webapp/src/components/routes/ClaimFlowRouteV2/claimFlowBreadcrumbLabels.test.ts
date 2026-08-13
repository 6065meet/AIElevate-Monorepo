import { beforeEach, describe, expect, it } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import {
  formatClaimFlowBreadcrumbIdValue,
  formatClaimFlowBreadcrumbPrefix,
  formatClaimFlowClaimBreadcrumbLabel,
  formatClaimFlowEncounterBreadcrumbLabel,
  formatClaimFlowServiceLineBreadcrumbLabel
} from './claimFlowBreadcrumbLabels'

describe('claimFlowBreadcrumbLabels', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  it('formats claim breadcrumb ids with the expected prefix', () => {
    const { t } = testContext.createEnvironment().i18n.i18nHelpers

    expect(formatClaimFlowClaimBreadcrumbLabel(t, '123')).toBe('CLM-123')
  })

  it('formats encounter breadcrumb ids with the expected prefix', () => {
    const { t } = testContext.createEnvironment().i18n.i18nHelpers

    expect(formatClaimFlowEncounterBreadcrumbLabel(t, '123')).toBe('ENC-123')
  })

  it('formats service breadcrumb ids with the expected prefix', () => {
    const { t } = testContext.createEnvironment().i18n.i18nHelpers

    expect(formatClaimFlowServiceLineBreadcrumbLabel(t, '123')).toBe('SL-123')
  })

  it('formats the breadcrumb prefix without an id', () => {
    const { t } = testContext.createEnvironment().i18n.i18nHelpers

    expect(formatClaimFlowBreadcrumbPrefix(t, 'claim')).toBe('CLM-')
  })

  it('returns the backend breadcrumb id unchanged', () => {
    expect(formatClaimFlowBreadcrumbIdValue('  123  ')).toBe('  123  ')
  })
})

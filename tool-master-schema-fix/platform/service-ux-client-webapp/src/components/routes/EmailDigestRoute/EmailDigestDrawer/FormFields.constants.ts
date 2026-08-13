import { TestSelectors } from '@/library-common-resources/testing'

export const EmailDigestDrawerSelectors =
  TestSelectors.webapp.EmailDigestDrawerSelectors

export const TRANS_BASE = 'routes.emailDigest.drawer' as const
export const TRANS_BASE_FIELDS = `${TRANS_BASE}.fields` as const

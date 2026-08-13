const TRANS_BASE = 'routes.emailDigest.drawer.tabs' as const

export type EmailDigestDrawerTab = 'details' | 'reports'
export type EmailDigestDrawerFooterKey = 'detailsActions'

type EmailDigestDrawerTabLabelKey =
  | `${typeof TRANS_BASE}.details`
  | `${typeof TRANS_BASE}.generatedReports`

export interface EmailDigestDrawerTabConfig {
  labelKey: EmailDigestDrawerTabLabelKey
  id: EmailDigestDrawerTab
  route: string
  // Optional key that lets the active tab populate a layout-owned DrawerFooter.
  footerKey?: EmailDigestDrawerFooterKey
}

export const EMAIL_DIGEST_EDIT_DRAWER_TABS: EmailDigestDrawerTabConfig[] = [
  {
    labelKey: `${TRANS_BASE}.details`,
    id: 'details',
    route: '/email-digest/$schedulerId/edit/details',
    footerKey: 'detailsActions'
  },
  {
    labelKey: `${TRANS_BASE}.generatedReports`,
    id: 'reports',
    route: '/email-digest/$schedulerId/edit/reports'
  }
]

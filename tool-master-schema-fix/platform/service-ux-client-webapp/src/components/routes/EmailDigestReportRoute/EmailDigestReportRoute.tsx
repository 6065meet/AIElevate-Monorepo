import { useParams, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { EMAIL_DIGEST_REPORT_READY_MARKER_PROPS } from '@/library-common-resources/constants'
import { usePrintMedia } from '@/src/hooks/usePrintMedia'
import { useStores } from '@/src/hooks/useStores'
import ThemeHeadTemplate from '@/src/theme/default/ThemeHeadTemplate'
import { EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE } from '@/src/utils/emailDigestReportRenderMode'
import './EmailDigestReportRoute.css'
import {
  EMAIL_DIGEST_REPORT_TRANS_BASE,
  EmailDigestReportRouteSelectors
} from './EmailDigestReportRoute.constants'
import { resolveEmailDigestReportRouteState } from './EmailDigestReportRoute.utils'
import { EmailDigestReportRouteContent } from './EmailDigestReportRouteContent'
import { EmailDigestReportRouteDownloadOverlay } from './EmailDigestReportRouteDownloadOverlay'
import { EmailDigestReportRouteFooter } from './EmailDigestReportRouteFooter'
import { EmailDigestReportRouteHeader } from './EmailDigestReportRouteHeader'
import { EmailDigestReportRouteOrganizationsSection } from './EmailDigestReportRouteOrganizationsSection'

/**
 * Email Digest Report Route component
 * Renders a styled email digest report for backend image generation
 * This is a standalone route without navigation/header elements, forced to light mode
 */
export default observer(function EmailDigestReportRoute() {
  const { emailDigestStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const { reportId } = useParams({
    from: '/public/email-digest-report/$reportId'
  })
  const {
    access_token: accessToken,
    print,
    renderMode
  } = useSearch({
    from: '/public/email-digest-report/$reportId'
  })
  const isPrintMedia = usePrintMedia()
  const routeState = resolveEmailDigestReportRouteState({
    pathname: window.location.pathname,
    search: window.location.search,
    isPrintMedia,
    print,
    renderMode
  })
  const documentTitle = t('document.title', {
    pageTitle:
      emailDigestStore.reportTitle ??
      t(`${EMAIL_DIGEST_REPORT_TRANS_BASE}.documentTitle`)
  })

  // Loads full report details (widgets + frequency) so the ready marker is only
  // emitted after frequency-specific labels are populated — prevents the screenshot
  // service from capturing a stale "Last Period at a Glance" fallback title.
  useEffect(() => {
    emailDigestStore.loadReportDetails(reportId, accessToken)
  }, [emailDigestStore, reportId, accessToken])

  // Sync the current report render mode to the store so widgets can distinguish
  // preview, email-image capture, and PDF export behavior.
  useEffect(() => {
    emailDigestStore.setReportRenderMode(routeState.reportRenderMode)

    return () => {
      emailDigestStore.setReportRenderMode(EMAIL_DIGEST_REPORT_VIEW_RENDER_MODE)
    }
  }, [emailDigestStore, routeState.reportRenderMode])

  return (
    <>
      <ThemeHeadTemplate documentTitle={documentTitle} />
      <div
        data-testid={EmailDigestReportRouteSelectors.container}
        className={routeState.pageClassName}
      >
        {!routeState.isPrintMode && <EmailDigestReportRouteDownloadOverlay />}

        <div className={routeState.contentWidthClassName}>
          {emailDigestStore.isReportDetailsReady && (
            <div
              {...EMAIL_DIGEST_REPORT_READY_MARKER_PROPS}
              data-testid={EmailDigestReportRouteSelectors.state.ready}
              className="hidden"
            />
          )}
          {emailDigestStore.reportDetailsLoader.isError && (
            <div
              data-testid={EmailDigestReportRouteSelectors.state.error}
              className="hidden"
            />
          )}

          <EmailDigestReportRouteHeader />
          <EmailDigestReportRouteContent />
          <EmailDigestReportRouteOrganizationsSection />
          <EmailDigestReportRouteFooter
            showDashboardButton={!routeState.isPrintMode}
          />
        </div>
      </div>
    </>
  )
})

import { useParams, useSearch } from '@tanstack/react-router'
import { ArrowRight, Download } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { EMAIL_DIGEST_REPORT_READY_MARKER_PROPS } from '@/library-common-resources/constants'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  Heading,
  LoadingAnimation,
  PlatformLogo
} from '@/service-design-system'
import { ROUTES } from '@/src/config/routeConstants'
import { usePageExport } from '@/src/hooks/usePageExport'
import { useOsColorSchemeDark } from '@/src/hooks/usePrefersColorSchemeDark'
import { useStores } from '@/src/hooks/useStores'
import ThemeHeadTemplate from '@/src/theme/default/ThemeHeadTemplate'
import { ContextHelp } from '../../ui/ContextHelp'
import './EmailDigestReportRoute.css'
import { ActionItemsWidget } from './ActionItemsWidget'
import { AtAGlanceWidget } from './AtAGlanceWidget'
import {
  handleExportPdf,
  handleViewDashboard
} from './EmailDigestReportRoute.handlers'
import { KeyUpdatesWidget } from './KeyUpdatesWidget'
import { OrgTagList } from './OrgTagList'
import { UserActivityWidget } from './UserActivityWidget'

const TRANS_BASE = 'routes.emailDigestReport' as const
const EmailDigestReportRouteSelectors =
  TestSelectors.webapp.EmailDigestReportRouteSelectors

/**
 * Email Digest Report Route component
 * Renders a styled email digest report for backend image generation
 * This is a standalone route without navigation/header elements, forced to light mode
 */
export default observer(function EmailDigestReportRoute() {
  const { emailDigestStore, rootStore } = useStores()
  const { t, tPlural } = rootStore.i18nHelpers
  const { reportId } = useParams({ from: ROUTES.EMAIL_DIGEST_REPORT })
  const { access_token: accessToken, print } = useSearch({
    from: ROUTES.EMAIL_DIGEST_REPORT
  })
  const isPrintMode = !!print
  const { exportPage, isExporting } = usePageExport()
  const osDark = useOsColorSchemeDark()
  const buildVersion = import.meta.env.VITE_BUILD_VERSION || '0'
  const documentTitle = t('document.title', {
    pageTitle: t(`${TRANS_BASE}.documentTitle`)
  })

  // Loads full report details (widgets + frequency) so the ready marker is only
  // emitted after frequency-specific labels are populated — prevents the screenshot
  // service from capturing a stale "Last Period at a Glance" fallback title.
  useEffect(() => {
    emailDigestStore.loadReportDetails(reportId, accessToken)
  }, [emailDigestStore, reportId, accessToken])

  // Sync ?print=true URL param to the store so widgets can suppress interactive elements.
  useEffect(() => {
    emailDigestStore.setIsPrintMode(isPrintMode)
    return () => {
      emailDigestStore.setIsPrintMode(false)
    }
  }, [emailDigestStore, isPrintMode])

  return (
    <>
      <ThemeHeadTemplate
        documentTitle={documentTitle}
        lightOrDark={osDark ? 'dark' : 'light'}
        buildVersion={buildVersion}
      />
      <div
        data-testid={EmailDigestReportRouteSelectors.container}
        className="light min-h-screen bg-gray-200 px-8 pt-8"
      >
        {/* Download PDF button — fixed overlay, hidden in print mode and when printing via media query */}
        {!isPrintMode && (
          <div className="email-digest-report-download-overlay">
            <Button
              testIdKey={EmailDigestReportRouteSelectors.footer.downloadPdfKey}
              onClick={() =>
                handleExportPdf(exportPage, emailDigestStore.reportTitle)
              }
              variant="default"
              iconBefore={
                isExporting ? (
                  <LoadingAnimation width="1rem" />
                ) : (
                  <Download size={16} aria-hidden="true" />
                )
              }
              className="whitespace-nowrap"
              isDisabled={isExporting}
            >
              {isExporting
                ? t(`${TRANS_BASE}.footer.downloadPdfDownloading`)
                : t(`${TRANS_BASE}.footer.downloadPdf`)}
            </Button>
          </div>
        )}
        <div
          className={isPrintMode ? 'mx-auto max-w-2xl' : 'mx-auto max-w-4xl'}
        >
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

          {/* Header Section */}
          <header
            data-testid={EmailDigestReportRouteSelectors.header.container}
            className="email-digest-report-header relative px-8 pb-8 pt-12"
          >
            {/* Logo */}
            <div
              data-testid={EmailDigestReportRouteSelectors.header.logo}
              className="mb-6 flex-shrink-0"
            >
              <PlatformLogo dark={true} iconOnly={true} width="36px" />
            </div>

            {/* Title */}
            <Heading
              level={1}
              variant="h1"
              className="mb-6 text-white"
              testIdKey={EmailDigestReportRouteSelectors.header.titleKey}
            >
              {t(`${TRANS_BASE}.title`)}
            </Heading>

            {/* Date Range and Period */}
            {emailDigestStore.hasReportDateRange && (
              <div className="flex items-center gap-3">
                <p
                  className="font-bold text-white"
                  data-testid={EmailDigestReportRouteSelectors.header.dateRange}
                >
                  {t(`${TRANS_BASE}.header.dateRange`, {
                    startDate: emailDigestStore.reportStartDateFormatted ?? '',
                    endDate: emailDigestStore.reportEndDateFormatted ?? ''
                  })}
                </p>
                <span aria-hidden="true" className="text-white/80">
                  •
                </span>
                <p
                  className="text-white/80"
                  data-testid={EmailDigestReportRouteSelectors.header.period}
                >
                  {emailDigestStore.reportPeriodLabel}
                </p>
              </div>
            )}

            {/* Organization Tags */}
            {emailDigestStore.reportOrganizationNames.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <OrgTagList
                  names={emailDigestStore.reportOrganizationTagsVisible}
                  tagGroupTestIdKey={
                    EmailDigestReportRouteSelectors.header.orgTags
                  }
                  ariaLabel={t(`${TRANS_BASE}.header.orgTagsLabel`)}
                  tagClassName="!bg-white/15 !text-white"
                  showTooltip
                />
                {emailDigestStore.reportOrganizationTagsOverflowCount > 0 && (
                  <ContextHelp
                    testIdKey={
                      EmailDigestReportRouteSelectors.header.orgTagsOverflowKey
                    }
                    ariaLabel={tPlural(
                      `${TRANS_BASE}.header.orgTagsOverflowLabel`,
                      {
                        count:
                          emailDigestStore.reportOrganizationTagsOverflowCount
                      }
                    )}
                    className="text-xs font-semibold text-white focus-visible:ring-white/50"
                    content={
                      <div className="flex flex-col gap-1">
                        {emailDigestStore.reportOrganizationTagsOverflow.map(
                          name => (
                            <span key={name} className="text-sm">
                              {name}
                            </span>
                          )
                        )}
                      </div>
                    }
                  >
                    +{emailDigestStore.reportOrganizationTagsOverflowCount}
                  </ContextHelp>
                )}
              </div>
            )}
          </header>

          {/* Content Section */}
          <div
            data-testid={EmailDigestReportRouteSelectors.content.container}
            className="bg-gray-50 px-8"
          >
            {/* Greeting + Placeholder Content */}
            <div className="-mx-8 bg-gray-100 px-8 py-6">
              {/* Greeting */}
              <div
                data-testid={EmailDigestReportRouteSelectors.greeting.container}
                className="mb-6"
              >
                <Heading
                  level={2}
                  variant="h2"
                  className="font-bold text-gray-900"
                  testIdKey={EmailDigestReportRouteSelectors.greeting.textKey}
                >
                  {emailDigestStore.greetingText}
                </Heading>
              </div>

              {/* Placeholder Content */}
              <div className="space-y-4">
                <p
                  className="text-base leading-relaxed text-[var(--tokens-base-text)]"
                  data-testid={
                    EmailDigestReportRouteSelectors.content.placeholder
                  }
                >
                  {t(`${TRANS_BASE}.content.placeholder`)}
                </p>
              </div>
            </div>

            {/* Last Period at a Glance widget */}
            <div className="mt-8">
              <AtAGlanceWidget />
            </div>

            {/* Action Items widget */}
            <div className="mt-8">
              <ActionItemsWidget />
            </div>

            {/* User Activity widget */}
            <div className="mt-8">
              <UserActivityWidget />
            </div>

            {/* Key Updates widget */}
            <div className="mt-8">
              <KeyUpdatesWidget />
            </div>
          </div>

          {/* Organizations Selected Section */}
          {emailDigestStore.reportOrganizationNames.length > 0 && (
            <section
              data-testid={
                EmailDigestReportRouteSelectors.organizations.container
              }
              className="bg-white px-8 py-8"
            >
              <p
                data-testid={
                  EmailDigestReportRouteSelectors.organizations.titleKey
                }
                className="mb-8 text-sm font-bold uppercase tracking-wide text-gray-900"
              >
                {t(`${TRANS_BASE}.organizations.title`, {
                  count: emailDigestStore.reportOrganizationNames.length
                })}
              </p>
              <OrgTagList
                names={emailDigestStore.reportOrganizationNames}
                tagGroupTestIdKey={
                  EmailDigestReportRouteSelectors.organizations.orgTags
                }
                ariaLabel={t(`${TRANS_BASE}.header.orgTagsLabel`)}
                tagClassName="!bg-gray-100 !text-gray-900 !font-normal"
                showTooltip
              />
            </section>
          )}

          {/* Footer Section */}
          <footer
            data-testid={EmailDigestReportRouteSelectors.footer.container}
            className="email-digest-report-footer px-8 py-12 text-center"
          >
            {/* Logo */}
            <div
              data-testid={EmailDigestReportRouteSelectors.footer.logo}
              className="mb-8 flex justify-center"
            >
              <PlatformLogo dark={true} width="235px" />
            </div>

            {/* CTA Button — hidden in print/capture mode */}
            {!isPrintMode && (
              <div className="mb-8">
                <Button
                  testIdKey={
                    EmailDigestReportRouteSelectors.footer.ctaButtonKey
                  }
                  onClick={handleViewDashboard}
                  variant="default"
                  iconAfter={<ArrowRight size={20} aria-hidden="true" />}
                  className="whitespace-nowrap"
                >
                  {t(`${TRANS_BASE}.footer.viewDashboard`)}
                </Button>
              </div>
            )}

            {/* Copyright */}
            <p
              className="text-xs text-white/60"
              data-testid={EmailDigestReportRouteSelectors.footer.copyright}
            >
              {t(`${TRANS_BASE}.footer.copyright`)}
            </p>
          </footer>
        </div>
      </div>
    </>
  )
})

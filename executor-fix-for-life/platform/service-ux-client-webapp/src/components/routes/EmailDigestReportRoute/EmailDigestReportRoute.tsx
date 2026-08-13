import { useParams } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  Heading,
  Paragraph,
  PlatformLogo
} from '@/service-design-system'
import { DisplayValue } from '@/src/components/ui/DisplayValue'
import { ROUTES } from '@/src/config/routeConstants'
import { useStores } from '@/src/hooks/useStores'
import {
  handleContactSupport,
  handleManagePreferences,
  handleViewDashboard
} from './EmailDigestReportRoute.handlers'

const TRANS_BASE = 'routes.emailDigestReport' as const
const EmailDigestReportRouteSelectors =
  TestSelectors.webapp.EmailDigestReportRouteSelectors

/**
 * Email Digest Report Route component
 * Renders a styled email digest report for backend image generation
 * This is a standalone route without navigation/header elements, forced to light mode
 */
export default observer(function EmailDigestReportRoute() {
  const { userStore, emailDigestStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  // TODO: Use reportId to fetch and display actual report data from backend
  const { reportId } = useParams({ from: ROUTES.EMAIL_DIGEST_REPORT })

  return (
    <div
      data-testid-key={EmailDigestReportRouteSelectors.containerKey}
      className="light min-h-screen bg-white p-8"
    >
      <div className="mx-auto max-w-2xl">
        {/* Header Section */}
        <header
          data-testid-key={EmailDigestReportRouteSelectors.header.containerKey}
          className="relative bg-[#1e2875] px-8 pb-8 pt-12"
        >
          {/* Logo */}
          <div
            data-testid-key={EmailDigestReportRouteSelectors.header.logoKey}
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
          <div className="flex items-center gap-3">
            <Paragraph
              className="font-bold text-white"
              testIdKey={EmailDigestReportRouteSelectors.header.dateRangeKey}
            >
              {t(`${TRANS_BASE}.header.dateRange`, {
                startDate: emailDigestStore.reportStartDate,
                endDate: emailDigestStore.reportEndDate
              })}
            </Paragraph>
            <span aria-hidden="true" className="text-white/80">
              •
            </span>
            <Paragraph
              className="text-white/80"
              testIdKey={EmailDigestReportRouteSelectors.header.periodKey}
            >
              {t(`${TRANS_BASE}.header.period`)}
            </Paragraph>
          </div>
        </header>

        {/* Content Section */}
        <div
          data-testid-key={EmailDigestReportRouteSelectors.content.containerKey}
          className="bg-gray-50 px-8 py-10"
        >
          {/* Greeting */}
          <div
            data-testid-key={
              EmailDigestReportRouteSelectors.greeting.containerKey
            }
            className="mb-6"
          >
            <Heading
              level={2}
              variant="h2"
              className="font-bold text-gray-900"
              testIdKey={EmailDigestReportRouteSelectors.greeting.textKey}
            >
              <DisplayValue
                value={userStore.userNameFirst}
                render={firstName =>
                  t(`${TRANS_BASE}.greeting.hey`, { firstName })
                }
              />
            </Heading>
          </div>

          {/* Placeholder Content */}
          <div className="space-y-4">
            <Paragraph
              className="text-base leading-relaxed text-gray-800"
              testIdKey={EmailDigestReportRouteSelectors.content.placeholderKey}
            >
              {t(`${TRANS_BASE}.content.placeholder`)}
            </Paragraph>
          </div>

          {/* Development-only debug info */}
          {import.meta.env.DEV && reportId && (
            <div className="mt-8 rounded border border-gray-200 bg-gray-50 p-4">
              <Paragraph className="text-xs text-gray-500">
                Report ID: {reportId}
              </Paragraph>
            </div>
          )}
        </div>

        {/* Footer Section */}
        <footer
          data-testid-key={EmailDigestReportRouteSelectors.footer.containerKey}
          className="bg-[#2a2a2a] px-8 py-12 text-center"
        >
          {/* Logo */}
          <div
            data-testid-key={EmailDigestReportRouteSelectors.footer.logoKey}
            className="mb-8 flex justify-center"
          >
            <PlatformLogo dark={true} width="235px" />
          </div>

          {/* CTA Button */}
          <div className="mb-8">
            <Button
              data-testid-key={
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

          {/* Footer Links */}
          <div className="mb-6 flex items-center justify-center gap-3">
            <a
              data-testid-key={
                EmailDigestReportRouteSelectors.footer.preferencesLinkKey
              }
              href="#"
              onClick={handleManagePreferences}
              className="text-xs text-white/80"
            >
              {t(`${TRANS_BASE}.footer.managePreferences`)}
            </a>
            <span aria-hidden="true" className="text-white/80">
              •
            </span>
            <a
              data-testid-key={
                EmailDigestReportRouteSelectors.footer.supportLinkKey
              }
              href="#"
              onClick={handleContactSupport}
              className="text-xs text-white/80"
            >
              {t(`${TRANS_BASE}.footer.contactSupport`)}
            </a>
          </div>

          {/* Copyright */}
          <Paragraph
            className="text-xs text-white/60"
            testIdKey={EmailDigestReportRouteSelectors.footer.copyrightKey}
          >
            {t(`${TRANS_BASE}.footer.copyright`)}
          </Paragraph>
        </footer>
      </div>
    </div>
  )
})

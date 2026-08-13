import { observer } from 'mobx-react-lite'
import { Heading, PlatformMark } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { ContextHelp } from '../../ui/ContextHelp'
import {
  EMAIL_DIGEST_REPORT_TRANS_BASE,
  EmailDigestReportRouteSelectors
} from './EmailDigestReportRoute.constants'
import { OrgTagList } from './OrgTagList'

/**
 * Header section for the public email digest report.
 */
export const EmailDigestReportRouteHeader = observer(
  function EmailDigestReportRouteHeader() {
    const { emailDigestStore, rootStore } = useStores()
    const { t, tPlural } = rootStore.i18nHelpers

    return (
      <header
        data-testid={EmailDigestReportRouteSelectors.header.container}
        className="email-digest-report-header relative px-8 pb-8 pt-12"
      >
        <div
          data-testid={EmailDigestReportRouteSelectors.header.logo}
          className="mb-6 flex-shrink-0"
        >
          <PlatformMark width="56px" />
        </div>

        <Heading
          level={1}
          variant="h1"
          className="email-digest-report-title mb-6 text-white"
          testIdKey={EmailDigestReportRouteSelectors.header.titleKey}
        >
          {emailDigestStore.reportTitle ??
            t(`${EMAIL_DIGEST_REPORT_TRANS_BASE}.title`)}
        </Heading>

        {emailDigestStore.reportDateLabel != null && (
          <div className="flex items-center gap-3">
            <p
              className="font-bold text-white"
              data-testid={EmailDigestReportRouteSelectors.header.dateRange}
            >
              {emailDigestStore.reportDateLabel}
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

        {emailDigestStore.reportOrganizationNames.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <OrgTagList
              names={emailDigestStore.reportOrganizationTagsVisible}
              tagGroupTestIdKey={EmailDigestReportRouteSelectors.header.orgTags}
              ariaLabel={t(
                `${EMAIL_DIGEST_REPORT_TRANS_BASE}.header.orgTagsLabel`
              )}
              tagClassName="!bg-white/15 !text-white"
              showTooltip
            />

            {emailDigestStore.reportOrganizationTagsOverflowCount > 0 && (
              <ContextHelp
                testIdKey={
                  EmailDigestReportRouteSelectors.header.orgTagsOverflowKey
                }
                ariaLabel={tPlural(
                  `${EMAIL_DIGEST_REPORT_TRANS_BASE}.header.orgTagsOverflowLabel`,
                  {
                    count: emailDigestStore.reportOrganizationTagsOverflowCount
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
    )
  }
)

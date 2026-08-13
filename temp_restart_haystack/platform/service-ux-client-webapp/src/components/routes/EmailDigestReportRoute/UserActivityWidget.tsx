import { Download, FileCheck, Users } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Loader } from '@/src/components/ui/Loader'
import { NoDataCard } from '@/src/components/ui/NoDataCard'
import { useStores } from '@/src/hooks/useStores'
import { StatCard } from './StatCard'

const TRANS_BASE = 'routes.emailDigestReport.userActivity' as const
const Selectors = TestSelectors.webapp.UserActivityWidgetSelectors

/**
 * "User Activity" widget for the EmailDigestReportRoute.
 * Renders user logins, claims viewed, and 837 files downloaded counts with trend badges.
 * Data is loaded at the route level before this component mounts.
 */
export const UserActivityWidget = observer(function UserActivityWidget() {
  const { emailDigestStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers
  const details = emailDigestStore.reportDetails
  const hasData =
    details?.userLoginCount != null ||
    details?.claimsViewedCount != null ||
    details?.file837DownloadedCount != null

  return (
    <Loader stores={emailDigestStore.reportDetailsLoader}>
      <div data-testid={Selectors.container} className="pb-8">
        <p
          data-testid={Selectors.title}
          className="mb-6 text-sm font-bold uppercase tracking-wide text-gray-900"
        >
          {t(`${TRANS_BASE}.title`)}
        </p>

        {hasData ? (
          <div className="flex gap-4">
            <StatCard
              icon={
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-100">
                  <Users aria-hidden="true" className="h-7 w-7 text-blue-500" />
                </div>
              }
              count={details?.userLoginCount}
              label={t(`${TRANS_BASE}.userLogins`)}
              trendValue={details?.userLoginTrendValue}
              trendPercent={details?.userLoginTrendPercent}
              cardTestIdKey={Selectors.userLoginKey}
              countTestIdKey={Selectors.userLoginCountKey}
              trendTestIdKey={Selectors.userLoginTrendKey}
            />

            <StatCard
              icon={
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-100">
                  <FileCheck
                    aria-hidden="true"
                    className="h-7 w-7 text-teal-500"
                  />
                </div>
              }
              count={details?.claimsViewedCount}
              label={t(`${TRANS_BASE}.claimsViewed`)}
              trendValue={details?.claimsViewedTrendValue}
              trendPercent={details?.claimsViewedTrendPercent}
              cardTestIdKey={Selectors.claimsViewedKey}
              countTestIdKey={Selectors.claimsViewedCountKey}
              trendTestIdKey={Selectors.claimsViewedTrendKey}
            />

            <StatCard
              icon={
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-purple-100">
                  <Download
                    aria-hidden="true"
                    className="h-7 w-7 text-purple-500"
                  />
                </div>
              }
              count={details?.file837DownloadedCount}
              label={t(`${TRANS_BASE}.file837Downloaded`)}
              trendValue={details?.file837DownloadedTrendValue}
              trendPercent={details?.file837DownloadedTrendPercent}
              cardTestIdKey={Selectors.file837DownloadedKey}
              countTestIdKey={Selectors.file837DownloadedCountKey}
              trendTestIdKey={Selectors.file837DownloadedTrendKey}
            />
          </div>
        ) : (
          <NoDataCard />
        )}
      </div>
    </Loader>
  )
})

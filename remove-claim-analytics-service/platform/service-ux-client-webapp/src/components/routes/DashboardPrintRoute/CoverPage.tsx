import type { FC } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { PlatformLogo, PoweredByLogo, Skeleton } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'

interface CoverPageProps {
  title: string
  websiteUrl?: string
  generatedBy: string
  createdDate: string
  dateRange: string
  organizationNames?: string[]
  isLoadingOrganizationNames?: boolean
  organizationNamesError?: Error | null
}

/**
 * Cover page component for printed reports
 * Displays report title, date range, and metadata like generation info
 * This component uses PrintContext to get centralized data
 */
export const CoverPage: FC<CoverPageProps> = ({
  title,
  websiteUrl,
  generatedBy,
  dateRange,
  createdDate,
  organizationNames,
  isLoadingOrganizationNames,
  organizationNamesError
}) => {
  const { t } = useTypedI18n()

  return (
    <div
      data-testid={
        TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.container
      }
      className="flex flex-col h-full p-[5rem] gap-[10rem]"
      style={{
        backgroundImage: 'url(/twin-peaks.webp)',
        backgroundSize: '100%',
        backgroundPosition: 'bottom right',
        backgroundRepeat: 'no-repeat'
      }}
    >
      {/* Top area with header logo - right aligned */}
      <div className="flex justify-end">
        <div className="flex items-center">
          <PlatformLogo
            dark={false}
            width="18.25675rem"
            data-testid={
              TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.logo
            }
          />
        </div>
      </div>

      {/* Main Title and Content Section */}
      <div className="flex-1 flex flex-col gap-[2.5rem]">
        <div className="flex flex-col gap-2">
          <h2
            className="text-[4rem] font-semibold text-[#252525] leading-[130%] -tracking-[0.03rem]"
            data-testid={
              TestSelectors.pages.DashboardPrintRouteSelectors.coverPage.title
            }
          >
            {title}
          </h2>
          <p
            className="text-[#7E7E7E] text-[1.5rem] leading-[130%] font-semibold -tracking-[0.009rem]"
            data-testid={
              TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                .dateRange
            }
          >
            {dateRange}
          </p>
        </div>

        {/* Metadata with vertical dashed line */}
        <div className="flex flex-col gap-[1.5rem] text-[#505050]">
          <div
            className="flex flex-col gap-2"
            data-testid={
              TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                .generatedBy.container
            }
          >
            <h3
              className="text-lg font-bold leading-[150%]"
              data-testid={
                TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                  .generatedBy.label
              }
            >
              {t('routes.dashboardPrint.cover.generatedBy')}
            </h3>
            <p
              className="text-sm"
              data-testid={
                TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                  .generatedBy.value
              }
            >
              {generatedBy}
            </p>
          </div>

          <div
            className="flex flex-col gap-2"
            data-testid={
              TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                .createdDate.container
            }
          >
            <h3
              className="text-lg font-bold leading-[150%]"
              data-testid={
                TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                  .createdDate.label
              }
            >
              {t('routes.dashboardPrint.cover.created')}
            </h3>
            <p
              className="text-sm"
              data-testid={
                TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                  .createdDate.value
              }
            >
              {createdDate}
            </p>
          </div>

          <div
            className="flex flex-col gap-2"
            data-testid={
              TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                .organizations.container
            }
          >
            <h3
              className="text-lg font-bold leading-[150%]"
              data-testid={
                TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                  .organizations.label
              }
            >
              {t('routes.dashboardPrint.cover.organizations')}
            </h3>
            {isLoadingOrganizationNames ? (
              <Skeleton
                className="w-1/2 h-6"
                data-testid={
                  TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                    .organizations.loading
                }
              />
            ) : organizationNamesError ? (
              <div
                className="text-red-500"
                data-testid={
                  TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                    .organizations.error
                }
              >
                {organizationNamesError.message}
              </div>
            ) : (
              organizationNames?.length && (
                <ul
                  data-testid={
                    TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                      .organizations.list
                  }
                  className={cn(
                    'gap-2 flex flex-col bg-[#FFFFFF55] rounded-xl',
                    {
                      'gap-1 grid grid-cols-2':
                        organizationNames.length >= 32 &&
                        organizationNames.length < 64,
                      'gap-0 grid grid-cols-3': organizationNames.length >= 64
                    }
                  )}
                >
                  {organizationNames.map(orgName => (
                    <li
                      key={orgName}
                      data-testid={
                        TestSelectors.pages.DashboardPrintRouteSelectors
                          .coverPage.organizations.item
                      }
                      data-testid-key={orgName}
                    >
                      {orgName}
                    </li>
                  ))}
                </ul>
              )
            )}
          </div>

          {websiteUrl && (
            <div className="mt-2">
              <a
                href={websiteUrl}
                className="underline"
                target="_blank"
                rel="noreferrer"
                data-testid={
                  TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
                    .websiteUrl
                }
              >
                {websiteUrl}
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div>
        <PoweredByLogo
          width="12.5rem"
          dark={false}
          data-testid={
            TestSelectors.pages.DashboardPrintRouteSelectors.coverPage
              .poweredByLogo
          }
        />
      </div>
    </div>
  )
}

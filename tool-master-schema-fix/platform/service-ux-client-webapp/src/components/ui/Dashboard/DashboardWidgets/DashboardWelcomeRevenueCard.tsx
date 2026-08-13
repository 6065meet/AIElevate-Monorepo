import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Card, CardContent, CardHeader, Heading } from '@/service-design-system'
import { InfoTooltip } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type { DashboardWelcomeWidgetStore } from '@/src/stores/DashboardStore'
import { DashboardFactoid, DashboardFactoidRow } from '../DashboardFactoid'

export const DashboardWelcomeRevenueCard = observer(
  ({
    widgetStore,
    isPrinting = false
  }: {
    widgetStore: DashboardWelcomeWidgetStore
    isPrinting?: boolean
  }) => {
    const { i18n, t } = useTypedI18n()
    const { dashboardStore } = useStores()
    const mode = isPrinting ? 'print' : 'dashboard'
    const tooltip = t('routes.dashboard.widget.welcome.potentialRevenueTooltip')

    return (
      <Card
        className={cn('min-w-[28.5rem] border-none bg-muted shadow-none', {
          'rounded-xl': isPrinting
        })}
      >
        <CardHeader className="p-6 pb-4">
          {isPrinting ? (
            <h2 className="text-[1.875rem] font-semibold leading-[130%] -tracking-[0.01406rem]">
              {widgetStore.getPrintPotentialRevenueLabel(i18n)}
            </h2>
          ) : (
            <div className="flex items-center gap-2">
              <Heading
                testIdKey={
                  TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
                    .potentialRevenueLabel
                }
                level={3}
                variant="h6"
              >
                {widgetStore.getPotentialRevenueLabel(i18n)}
              </Heading>
              <InfoTooltip
                content={tooltip}
                ariaLabel={tooltip}
                testIdKey={
                  TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
                    .potentialRevenueTooltipTrigger
                }
              />
            </div>
          )}
        </CardHeader>
        <CardContent topPadding="none" className="px-6 pb-6">
          <DashboardFactoidRow>
            <DashboardFactoid
              isLoading={widgetStore.isLoading}
              fact={widgetStore.getPotentialRevenueSelectedDateRange(i18n)}
              isFactHighlighted
              factSize="xl"
              mode={mode}
              details={dashboardStore.getDateRangeForDisplay(false)}
              detailSize={isPrinting ? 'sm' : undefined}
              testIdKey={
                TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
                  .potentialRevenueCurrentPeriod
              }
            />
            <DashboardFactoid
              isLoading={widgetStore.isLoading}
              fact={widgetStore.getPotentialRevenueLastYearFact(i18n)}
              factSize={isPrinting ? 'md' : undefined}
              mode={mode}
              details={widgetStore.getPotentialRevenueLastYearDetails(i18n)}
              detailSize={isPrinting ? 'sm' : undefined}
              testIdKey={
                TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
                  .potentialRevenueLastYear
              }
            />
          </DashboardFactoidRow>
        </CardContent>
      </Card>
    )
  }
)

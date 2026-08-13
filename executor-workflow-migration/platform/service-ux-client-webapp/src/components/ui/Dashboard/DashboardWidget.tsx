import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  BarChartWidgetStore,
  DashboardKPIWidgetStore,
  DashboardWelcomeWidgetStore,
  type DashboardWidgetStore,
  DeniedClaimsExpandedWidgetStore,
  StackedBarChartWidgetStore,
  TopPayersWidgetStore
} from '@/src/stores/DashboardStore'
import { DashboardCardError, DashboardCardNoData } from './DashboardCard'
import { DashboardWidgetCard } from './DashboardWidgetCard'
import {
  BarChartWidget,
  DashboardKPIWidget,
  DashboardWelcomeWidget,
  DeniedClaimsExpandedWidget,
  StackedBarChartWidget,
  TopPayersTable,
  TopPayersWidget
} from './DashboardWidgets'

export const DashboardWidget = observer(
  ({
    widgetStore,
    isPrinting = false,
    children
  }: {
    widgetStore: DashboardWidgetStore
    isPrinting?: boolean
    children?: ReactNode
  }) => {
    const { i18n } = useTypedI18n()

    if (widgetStore.errorAsString) {
      return (
        <DashboardWidgetCard
          title={widgetStore.getTitle()}
          isLoading={widgetStore.isLoading}
          testId={widgetStore.testId}
          className="relative"
          mode={isPrinting ? 'print' : 'dashboard'}
        >
          <DashboardCardError error={new Error(widgetStore.errorAsString)} />
        </DashboardWidgetCard>
      )
    }

    if (widgetStore.noDataToDisplayYet) {
      return (
        <DashboardWidgetCard
          title={widgetStore.getTitle()}
          isLoading={widgetStore.isLoading}
          testId={widgetStore.testId}
          className="relative"
          mode={isPrinting ? 'print' : 'dashboard'}
        >
          <DashboardCardNoData />
        </DashboardWidgetCard>
      )
    }

    if (widgetStore instanceof DashboardKPIWidgetStore) {
      return (
        <DashboardKPIWidget
          widgetStore={widgetStore}
          testId={widgetStore.testId}
          isPrinting={isPrinting}
        />
      )
    }

    if (widgetStore instanceof BarChartWidgetStore) {
      return (
        <BarChartWidget
          widgetStore={widgetStore}
          testId={widgetStore.testId}
          isPrinting={isPrinting}
        />
      )
    }

    if (widgetStore instanceof StackedBarChartWidgetStore) {
      return (
        <StackedBarChartWidget
          widgetStore={widgetStore}
          testId={widgetStore.testId}
          isPrinting={isPrinting}
        />
      )
    }

    if (widgetStore instanceof TopPayersWidgetStore) {
      return (
        <TopPayersWidget
          widgetStore={widgetStore}
          testId={widgetStore.testId}
          isPrinting={isPrinting}
        >
          {isPrinting ? <TopPayersTable widgetStore={widgetStore} /> : null}
        </TopPayersWidget>
      )
    }

    if (widgetStore instanceof DeniedClaimsExpandedWidgetStore) {
      return (
        <DeniedClaimsExpandedWidget
          widgetStore={widgetStore}
          testId={widgetStore.testId}
          isPrinting={isPrinting}
        >
          {children}
        </DeniedClaimsExpandedWidget>
      )
    }

    if (widgetStore instanceof DashboardWelcomeWidgetStore) {
      return (
        <DashboardWelcomeWidget
          widgetStore={widgetStore}
          isPrinting={isPrinting}
        />
      )
    }

    if (widgetStore && typeof widgetStore === 'object') {
      console.error(
        `Unknown widget type: ${(widgetStore as object).constructor.name}`
      )
      return null
    }
    console.error('Unknown widget type')
    return null
  }
)

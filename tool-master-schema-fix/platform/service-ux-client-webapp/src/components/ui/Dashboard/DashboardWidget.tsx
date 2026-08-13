import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  BarChartWidgetStore,
  DashboardKPIWidgetStore,
  DashboardWelcomeWidgetStore,
  type DashboardWidgetStore,
  DeniedClaimsExpandedWidgetStore,
  StackedBarChartWidgetStore
} from '@/src/stores/DashboardStore'
import { DashboardCardError, DashboardCardNoData } from './DashboardCard'
import { DashboardWidgetCard } from './DashboardWidgetCard'
import {
  BarChartWidget,
  DashboardKPIWidget,
  DashboardWelcomeWidget,
  DeniedClaimsExpandedWidget,
  StackedBarChartWidget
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
          testIdKey={widgetStore.testId}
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
          testIdKey={widgetStore.testId}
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
          testIdKey={widgetStore.testId}
          isPrinting={isPrinting}
        />
      )
    }

    if (widgetStore instanceof BarChartWidgetStore) {
      return (
        <BarChartWidget
          widgetStore={widgetStore}
          testIdKey={widgetStore.testId}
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

    if (widgetStore instanceof DeniedClaimsExpandedWidgetStore) {
      return (
        <DeniedClaimsExpandedWidget
          widgetStore={widgetStore}
          testIdKey={widgetStore.testId}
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

    return logUnknownWidgetType(widgetStore)
  }
)

// Defensive fallback: the union type says this is unreachable, but untyped
// callers could still pass an unexpected store. Accepting `unknown` lets us
// narrow honestly instead of casting the exhausted union.
function logUnknownWidgetType(widgetStore: unknown): null {
  if (widgetStore && typeof widgetStore === 'object') {
    console.error(`Unknown widget type: ${widgetStore.constructor.name}`)
    return null
  }

  console.error('Unknown widget type')
  return null
}

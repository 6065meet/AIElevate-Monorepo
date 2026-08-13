import { observer } from 'mobx-react-lite'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  DashboardKPIWidgetStore,
  DashboardWelcomeWidgetStore,
  type DashboardWidgetStore
} from '@/src/stores/DashboardStore'
import { DashboardCardError, DashboardCardNoData } from './DashboardCard'
import { DashboardWidgetCard } from './DashboardWidgetCard'
import { DashboardKPIWidget, DashboardWelcomeWidget } from './DashboardWidgets'

export const DashboardWidget = observer(
  ({
    widgetStore,
    isPrinting = false
  }: {
    widgetStore: DashboardWidgetStore
    isPrinting?: boolean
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

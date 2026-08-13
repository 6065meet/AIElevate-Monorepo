import { observer } from 'mobx-react-lite'
import {
  DashboardCard,
  DashboardCardContent,
  DashboardCardError,
  DashboardCardHeader,
  DashboardCardNoData
} from '@/src/components/ui/Dashboard/DashboardCard'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { VisibleDashboardArea } from '@/src/stores/DashboardStore'
import { isConnectionLostError } from '../ErrorPage'
import { DashboardWidget } from './DashboardWidget'

export default observer(({ area }: { area: VisibleDashboardArea }) => {
  const { i18n } = useTypedI18n()
  const { userStore } = useStores()

  const title = area.getTitle(i18n, userStore.userNameFirst)

  // Check if any widget has a connection lost error - if so, throw it immediately
  // This takes priority over other error handling
  const connectionLostWidget = area.widgets.find(
    widget => widget.error && isConnectionLostError(widget.error)
  )
  if (connectionLostWidget) {
    throw connectionLostWidget.error
  }

  //if all widgets in this area have an error, return a single combined error for this area
  if (area.widgets.every(widget => widget.error)) {
    //create a combined error
    const combinedError = new Error(
      area.widgets.map(widget => widget.errorAsString).join('\n')
    )
    return (
      <DashboardCard testIdKey={area.testIdKey}>
        <DashboardCardHeader menu={area.menuItems}>{title}</DashboardCardHeader>
        <DashboardCardContent>
          <DashboardCardError error={combinedError} />
        </DashboardCardContent>
      </DashboardCard>
    )
  }

  //if all widgets in this area have no data to display yet, return a single no data state for this area
  if (area.widgets.every(widget => widget.noDataToDisplayYet)) {
    return (
      <DashboardCard testIdKey={area.testIdKey}>
        <DashboardCardHeader menu={area.menuItems}>{title}</DashboardCardHeader>
        <DashboardCardContent>
          <DashboardCardNoData />
        </DashboardCardContent>
      </DashboardCard>
    )
  }

  // Calculate responsive columns based on widget count
  const widgetCount = area.widgets.length
  const getGridClasses = () => {
    if (widgetCount === 1) {
      return 'grid grid-cols-1'
    } else if (widgetCount === 2) {
      return 'grid gap-x-4 gap-y-4 grid-cols-1 lg:grid-cols-2 lg:gap-x-4'
    } else {
      return 'grid gap-x-4 gap-y-4 grid-cols-1 lg:grid-cols-2 lg:gap-x-4 xl:grid-cols-3 xl:gap-x-6'
    }
  }

  return (
    <DashboardCard testIdKey={area.testIdKey}>
      <DashboardCardHeader menu={area.menuItems}>{title}</DashboardCardHeader>
      <DashboardCardContent>
        <div className={getGridClasses()}>
          {area.widgets.map(widget => {
            return <DashboardWidget key={widget.id} widgetStore={widget} />
          })}
        </div>
      </DashboardCardContent>
    </DashboardCard>
  )
})

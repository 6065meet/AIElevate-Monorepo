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
import { DashboardWidget } from './DashboardWidget'

export default observer(({ area }: { area: VisibleDashboardArea }) => {
  const { i18n } = useTypedI18n()
  const { userStore } = useStores()

  const title = area.getTitle(i18n, userStore.userNameFirst)
  //if all widgets in this area have an error, return a single combined error for this area
  if (area.widgets.every(widget => widget.error)) {
    //create a combined error
    const combinedError = new Error(
      area.widgets.map(widget => widget.errorAsString).join('\n')
    )
    return (
      <DashboardCard data-testid={area.testId}>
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
      <DashboardCard data-testid={area.testId}>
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
      return 'gap-6 grid grid-cols-1'
    } else if (widgetCount === 2) {
      return 'gap-6 grid grid-cols-1 sm:grid-cols-2'
    } else {
      return 'gap-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    }
  }

  return (
    <DashboardCard data-testid={area.testId}>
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

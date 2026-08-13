import { useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { useStores } from '@/src/hooks/useStores'
import { cn } from '@/src/libs/utils'
import type { DashboardRouteConfigStore } from '@/src/stores/DashboardStore'
import DashboardPrintRoute from '../../routes/DashboardPrintRoute/DashboardPrintRoute'
import { DashboardTools } from '../../routes/DashboardRoute/DashboardTools'
import PageContent, { DEFAULT_X_PADDING_CLASS } from '../../ui/PageContent'
import DashboardAreaRenderer from './DashboardAreaRenderer'

const DashboardRouteRenderer = observer(
  ({ route }: { route: DashboardRouteConfigStore }) => {
    const { organizationFilterStore } = useStores()
    //if all widgets in this area have an error, return a single combined error for this area
    if (route.widgets.every(widget => widget.error)) {
      //create a combined error
      const combinedError = new Error(
        route.widgets.map(widget => widget.errorAsString).join('\n')
      )
      throw new Error(
        `All widgets have an error for ${route.testId}: ${combinedError.message}`
      ) // This will be caught by the ErrorBoundary
    }
    return (
      <PageContent
        className="px-0 screen:px-0 gap-4"
        testIdKey={TestSelectors.pages.DashboardRouteSelectors.pageContent}
      >
        {organizationFilterStore.hasOrganizations && (
          <DashboardTools className={DEFAULT_X_PADDING_CLASS} />
        )}
        <div
          className={cn(
            'flex flex-col gap-4 screen:overflow-auto pb-4',
            DEFAULT_X_PADDING_CLASS
          )}
          data-testid={route.testId}
        >
          {route.areas.map(area => {
            return <DashboardAreaRenderer key={area.area.area} area={area} />
          })}
        </div>
      </PageContent>
    )
  }
)
const DashboardRoutePrintRenderer = observer(
  ({ route }: { route: DashboardRouteConfigStore }) => {
    return <DashboardPrintRoute route={route} />
  }
)

export default observer(({ route }: { route: DashboardRouteConfigStore }) => {
  const { print } = useSearch({
    strict: false
  })

  if (print) {
    return <DashboardRoutePrintRenderer route={route} />
  }

  return <DashboardRouteRenderer route={route} />
})

import type { ICellRendererParams } from 'ag-grid-community'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { useStores } from '@/src/hooks/useStores'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'
import { createEhrConnectionActionsMenuItems } from '../createEhrConnectionActionsMenuItems'

/**
 * Cell renderer for the EHR connection actions menu
 */
export const EhrConnectionActionsMenuCellRenderer = (
  params: ICellRendererParams<EhrConnectionRowData> & { isOnboarding?: boolean }
) => {
  const { ehrConnectionStore } = useStores()
  const isOnboarding = params.isOnboarding ?? false

  if (!params.data) return null

  const menuItems = createEhrConnectionActionsMenuItems({
    ehrConnectionStore,
    rowData: params.data,
    isOnboarding
  })

  return (
    <ActionsMenuCellRenderer
      params={params}
      menuItems={menuItems}
      testId={EhrConnectionRouteSelectors.rowActionsMenuContainer}
      menuTestIdKey={EhrConnectionRouteSelectors.rowActionsMenu}
    />
  )
}

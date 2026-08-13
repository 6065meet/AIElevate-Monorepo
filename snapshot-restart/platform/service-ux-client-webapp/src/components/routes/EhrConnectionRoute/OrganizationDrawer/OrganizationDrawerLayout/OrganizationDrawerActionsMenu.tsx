import { observer } from 'mobx-react-lite'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages/EhrConnectionRoute'
import {
  BasicMenu,
  MenuItem,
  Tooltip,
  TooltipTrigger
} from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import type { EhrConnectionRowData } from '@/src/stores/EhrConnectionStore'
import { createEhrConnectionActionsMenuItems } from '../../createEhrConnectionActionsMenuItems'
import { useOrganizationDrawerContext } from '../OrganizationDrawerContext'

interface OrganizationDrawerActionsMenuProps {
  organization: EhrConnectionRowData
}

export const OrganizationDrawerActionsMenu = observer(
  function OrganizationDrawerActionsMenu({
    organization
  }: OrganizationDrawerActionsMenuProps) {
    const { ehrConnectionStore } = useStores()
    const { isEditTransitioning } = useOrganizationDrawerContext() ?? {
      isEditTransitioning: false
    }

    const menuItems = createEhrConnectionActionsMenuItems({
      ehrConnectionStore,
      rowData: organization,
      includeEdit: false
    })

    const visibleMenuItems = menuItems.filter(item => {
      if (item.show === undefined) return true
      if (typeof item.show === 'boolean') return item.show
      return item.show(organization)
    })

    if (visibleMenuItems.length === 0) return null

    const iconSize = 16
    const iconClass = 'mr-1'
    const menuItemClass = 'mb-2'

    return (
      <BasicMenu
        ariaLabel={ehrConnectionStore.t('common.labels.actions')}
        variant="ghost"
        size="icon"
        icon={<StandardIcon type="more" />}
        autoFocus={false}
        isDisabled={isEditTransitioning}
        tooltip={{
          content: ehrConnectionStore.t('common.labels.actions')
        }}
        testIdKey={EhrConnectionRouteSelectors.rowActionsMenu}
      >
        {visibleMenuItems.map((item, index) => {
          const IconComponent = item.icon

          const menuItem = (
            <MenuItem
              key={item.id}
              id={item.id}
              textValue={item.label}
              onAction={() => item.onAction(organization)}
              className={
                index < visibleMenuItems.length - 1 ? menuItemClass : undefined
              }
            >
              <IconComponent size={iconSize} className={iconClass} />
              {item.label}
            </MenuItem>
          )

          if (item.tooltip) {
            return (
              <TooltipTrigger key={item.id}>
                {menuItem}
                <Tooltip>
                  <div className="max-w-[400px]">{item.tooltip}</div>
                </Tooltip>
              </TooltipTrigger>
            )
          }

          return menuItem
        })}
      </BasicMenu>
    )
  }
)

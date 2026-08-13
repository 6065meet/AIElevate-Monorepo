import { observer } from 'mobx-react-lite'
import { ActionMenuItem, BasicMenu } from '@/service-design-system'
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

    return (
      <BasicMenu
        ariaLabel={ehrConnectionStore.t('common.labels.actions')}
        variant="ghost"
        size="icon"
        icon={<StandardIcon type="more" />}
        isDisabled={isEditTransitioning}
        tooltip={{
          content: ehrConnectionStore.t('common.labels.actions')
        }}
      >
        {visibleMenuItems.map(item => (
          <ActionMenuItem
            key={item.id}
            id={item.id}
            label={item.label}
            icon={item.icon}
            onAction={() => item.onAction(organization)}
            tooltip={item.tooltip}
          />
        ))}
      </BasicMenu>
    )
  }
)

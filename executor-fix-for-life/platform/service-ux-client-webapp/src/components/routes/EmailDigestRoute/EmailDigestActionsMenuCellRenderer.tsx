import type { ICellRendererParams } from 'ag-grid-community'
import { TestSelectors } from '@/library-common-resources/testing'
import type { ActionsMenuItem } from '@/src/components/ui/ActionsMenuCellRenderer'
import { ActionsMenuCellRenderer } from '@/src/components/ui/ActionsMenuCellRenderer'
import { StandardIcons } from '@/src/components/ui/StandardIcon'
import type { EmailDigestSchedulerEntity } from '@/src/entities/EmailDigestSchedulerEntity'
import { useStores } from '@/src/hooks/useStores'
import type { EmailDigestStore } from '@/src/stores/EmailDigestStore'
import {
  handleSchedulerDeletion,
  handleSchedulerEdition
} from './EmailDigestRoute.handlers'

const EmailDigestRouteSelectors = TestSelectors.webapp.EmailDigestRouteSelectors

/**
 * Cell renderer for the email digest schedulers actions menu
 */
export const EmailDigestActionsMenuCellRenderer = (
  params: ICellRendererParams<EmailDigestSchedulerEntity> & {
    store: EmailDigestStore
  }
) => {
  const { rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  if (!params.data) return null

  const menuItems: ActionsMenuItem<EmailDigestSchedulerEntity>[] = [
    {
      id: EmailDigestRouteSelectors.rowActionsEditKey,
      label: t('common.labels.edit'),
      icon: StandardIcons.edit,
      onAction: handleSchedulerEdition(params.store)
    },
    {
      id: EmailDigestRouteSelectors.rowActionsDeleteKey,
      label: t('common.labels.delete'),
      icon: StandardIcons.delete,
      onAction: handleSchedulerDeletion(params.store)
    }
  ]

  return (
    <ActionsMenuCellRenderer
      params={params}
      menuItems={menuItems}
      menuTestIdKey={EmailDigestRouteSelectors.rowActionsMenuKey}
    />
  )
}

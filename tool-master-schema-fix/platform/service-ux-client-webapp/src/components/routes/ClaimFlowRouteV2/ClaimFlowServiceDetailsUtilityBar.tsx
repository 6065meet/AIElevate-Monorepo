import { observer } from 'mobx-react-lite'
import type { ServiceDomain } from '@/library-common-resources/validators/domains/Service'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import {
  PageUtilityBar,
  type PageUtilityBarCopyText
} from '@/src/components/ui/PageUtilityBar'
import { ShareLinkMenuItem } from '@/src/components/ui/ShareLinkMenuItem'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { type UseTypedI18n, useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  formatAppealDueDate,
  isAppealDeadlineUrgent
} from '@/src/libs/helpers/appealDeadline'
import type { BaseStore } from '@/src/stores/BaseStore'
import { handleShareLink } from './ClaimFlowShareLink.handlers'
import type { ClaimFlowUtilityBarTagItem } from './ClaimFlowUtilityBarTags'

const SERVICES_TRANS_BASE = 'routes.claimFlow.2.tabs.services' as const
const SERVICE_APPEAL_STATUS_TRANS_BASE =
  `${SERVICES_TRANS_BASE}.appealStatus` as const
const SERVICES_ACTIONS_TRANS_BASE =
  `${SERVICES_TRANS_BASE}.rowActionsMenu` as const
const TRANS_BASE = 'routes.claimFlow.2.serviceDetails.utilityBar' as const

function resolveServiceStatusTagItem(
  t: UseTypedI18n['t'],
  appealStatus: ServiceDomain.ServiceAppealStatus
): ClaimFlowUtilityBarTagItem {
  switch (appealStatus) {
    case 'created':
      return {
        id: 'service-status',
        label: t(`${SERVICE_APPEAL_STATUS_TRANS_BASE}.created`),
        variant: 'outline'
      }
    case 'approved':
      return {
        id: 'service-status',
        label: t(`${SERVICE_APPEAL_STATUS_TRANS_BASE}.approved`),
        variant: 'success'
      }
    case 'submitted':
      return {
        id: 'service-status',
        label: t(`${SERVICE_APPEAL_STATUS_TRANS_BASE}.submitted`),
        variant: 'yellow'
      }
    case 'denied':
      return {
        id: 'service-status',
        label: t(`${SERVICE_APPEAL_STATUS_TRANS_BASE}.denied`),
        variant: 'error',
        isOutlined: true
      }
  }
}

function buildUtilityBarTagItems(
  t: UseTypedI18n['t'],
  appealStatus: ServiceDomain.ServiceAppealStatus | null,
  daysUntilDue: number | null,
  organizationName: string | null
): ClaimFlowUtilityBarTagItem[] {
  const items: ClaimFlowUtilityBarTagItem[] = []

  if (organizationName) {
    items.push({
      id: 'organization',
      label: organizationName,
      variant: 'outline'
    })
  }

  if (appealStatus) {
    items.push(resolveServiceStatusTagItem(t, appealStatus))
  }

  const appealDueDateLabel = formatAppealDueDate(daysUntilDue)
  if (!appealDueDateLabel) {
    return items
  }

  const isAppealUrgent = isAppealDeadlineUrgent(daysUntilDue)

  items.push({
    id: 'appeal-by-date',
    label: t(`${TRANS_BASE}.appealByDate`, {
      date: appealDueDateLabel
    }),
    variant: isAppealUrgent ? 'error' : 'outline',
    isOutlined: isAppealUrgent,
    withClock: true
  })

  return items
}

interface ClaimFlowServiceDetailsUtilityBarProps {
  routeStore: BaseStore & {
    activeServiceId?: string | null
    service: { id: string; organizationName?: string | null } | null
    serviceTitle: string
    serviceAppealStatus: ServiceDomain.ServiceAppealStatus | null
    serviceAppealDaysUntilDue: number | null
    navigateBack: () => void
  }
}

/**
 * Utility bar for service details that encapsulates service status/appeal tag rendering from store state.
 */
export const ClaimFlowServiceDetailsUtilityBar = observer(
  function ClaimFlowServiceDetailsUtilityBar({
    routeStore
  }: ClaimFlowServiceDetailsUtilityBarProps) {
    const { t } = useTypedI18n()
    const copyableServiceId =
      routeStore.activeServiceId ?? routeStore.service?.id ?? ''
    const copyText: PageUtilityBarCopyText = routeStore.service?.id ?? {
      isLoading: true
    }
    const shareLinkHandler = handleShareLink(routeStore)
    const isShareLinkDisabled = !copyableServiceId

    const utilityBarTagItems = buildUtilityBarTagItems(
      t,
      routeStore.serviceAppealStatus,
      routeStore.serviceAppealDaysUntilDue,
      routeStore.service?.organizationName ?? null
    )

    return (
      <PageUtilityBar
        title={routeStore.serviceTitle}
        copyText={copyText}
        onBack={() => {
          routeStore.navigateBack()
        }}
        afterTitleSlot={
          utilityBarTagItems.length > 0 ? (
            <BasicTagGroup
              items={utilityBarTagItems}
              aria-label={t(`${SERVICES_TRANS_BASE}.columns.appealStatus`)}
            >
              {item => (
                <BasicTag
                  key={item.id}
                  textValue={item.label}
                  size="micro"
                  shape="pill"
                  variant={item.variant}
                  isOutlined={item.isOutlined}
                  leading={
                    item.withClock ? (
                      <StandardIcon type="clock" size={14} />
                    ) : undefined
                  }
                >
                  {item.label}
                </BasicTag>
              )}
            </BasicTagGroup>
          ) : undefined
        }
        menuItems={
          <ShareLinkMenuItem
            onAction={shareLinkHandler}
            isDisabled={isShareLinkDisabled}
          />
        }
        menuAriaLabel={t(`${SERVICES_ACTIONS_TRANS_BASE}.tooltip`)}
        isMenuDisabled={isShareLinkDisabled}
      />
    )
  }
)

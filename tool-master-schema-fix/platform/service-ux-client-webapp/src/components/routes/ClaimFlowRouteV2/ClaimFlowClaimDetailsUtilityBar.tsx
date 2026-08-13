import { observer } from 'mobx-react-lite'
import { match } from 'ts-pattern'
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
import type { ClaimFlowClaimDetailsStatus } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'
import { handleShareLink } from './ClaimFlowShareLink.handlers'
import type { ClaimFlowUtilityBarTagItem } from './ClaimFlowUtilityBarTags'

const CLAIMS_TRANS_BASE = 'routes.claimFlow.2.tabs.claims' as const
const CLAIM_APPEAL_STATUS_TRANS_BASE =
  `${CLAIMS_TRANS_BASE}.appealStatus` as const
const CLAIMS_ACTIONS_TRANS_BASE = `${CLAIMS_TRANS_BASE}.rowActionsMenu` as const
const TRANS_BASE = 'routes.claimFlow.2.claimDetails.utilityBar' as const

function buildUtilityBarTagItems(
  t: UseTypedI18n['t'],
  claimStatus: ClaimFlowClaimDetailsStatus,
  claimAppealDaysUntilDue: number | null,
  organizationName: string | null
): ClaimFlowUtilityBarTagItem[] {
  const claimStatusTagItem = match(claimStatus)
    .with('created', () => ({
      id: 'claim-status',
      label: t(`${CLAIM_APPEAL_STATUS_TRANS_BASE}.created`),
      variant: 'outline' as const
    }))
    .with('approved', () => ({
      id: 'claim-status',
      label: t(`${CLAIM_APPEAL_STATUS_TRANS_BASE}.approved`),
      variant: 'success' as const
    }))
    .with('submitted', () => ({
      id: 'claim-status',
      label: t(`${CLAIM_APPEAL_STATUS_TRANS_BASE}.submitted`),
      variant: 'yellow' as const
    }))
    .with('denied', () => ({
      id: 'claim-status',
      label: t(`${CLAIM_APPEAL_STATUS_TRANS_BASE}.denied`),
      variant: 'error' as const,
      isOutlined: true
    }))
    .exhaustive()

  const items: ClaimFlowUtilityBarTagItem[] = organizationName
    ? [
        { id: 'organization', label: organizationName, variant: 'outline' },
        claimStatusTagItem
      ]
    : [claimStatusTagItem]

  const appealDueDateLabel = formatAppealDueDate(
    claimAppealDaysUntilDue ?? undefined
  )
  if (!appealDueDateLabel) {
    return items
  }

  const isAppealUrgent = isAppealDeadlineUrgent(
    claimAppealDaysUntilDue ?? undefined
  )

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

interface ClaimFlowClaimDetailsUtilityBarProps {
  routeStore: BaseStore & {
    activeClaimId?: string | null
    claim: { id: string } | null
    claimTitle: string
    claimStatus: ClaimFlowClaimDetailsStatus
    claimAppealDaysUntilDue: number | null
    organizationName?: string | null
    navigateBack: () => void
  }
}

/**
 * Utility bar for claim details that encapsulates status and appeal-date tag mapping from store state.
 */
export const ClaimFlowClaimDetailsUtilityBar = observer(
  function ClaimFlowClaimDetailsUtilityBar({
    routeStore
  }: ClaimFlowClaimDetailsUtilityBarProps) {
    const { t } = useTypedI18n()
    const copyableClaimId =
      routeStore.activeClaimId ?? routeStore.claim?.id ?? ''
    const copyText: PageUtilityBarCopyText = routeStore.claim?.id ?? {
      isLoading: true
    }
    const shareLinkHandler = handleShareLink(routeStore)
    const isShareLinkDisabled = !copyableClaimId

    const utilityBarTagItems = buildUtilityBarTagItems(
      t,
      routeStore.claimStatus,
      routeStore.claimAppealDaysUntilDue,
      routeStore.organizationName ?? null
    )

    return (
      <PageUtilityBar
        title={routeStore.claimTitle}
        copyText={copyText}
        onBack={() => {
          routeStore.navigateBack()
        }}
        afterTitleSlot={
          utilityBarTagItems.length > 0 ? (
            <BasicTagGroup
              items={utilityBarTagItems}
              aria-label={t(`${CLAIMS_TRANS_BASE}.columns.appealStatus`)}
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
        menuAriaLabel={t(`${CLAIMS_ACTIONS_TRANS_BASE}.tooltip`)}
        isMenuDisabled={isShareLinkDisabled}
      />
    )
  }
)

import { observer } from 'mobx-react-lite'
import { match } from 'ts-pattern'
import type { EncounterDomain } from '@/library-common-resources/validators/domains/Encounter'
import { BasicTag, BasicTagGroup } from '@/service-design-system'
import {
  PageUtilityBar,
  type PageUtilityBarCopyText
} from '@/src/components/ui/PageUtilityBar'
import { ShareLinkMenuItem } from '@/src/components/ui/ShareLinkMenuItem'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { type UseTypedI18n, useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  isAppealDeadlineUrgent,
  resolveDaysUntilDueFromAppealDeadline
} from '@/src/libs/helpers/appealDeadline'
import { dateFormatter } from '@/src/libs/helpers/dates'
import type { BaseStore } from '@/src/stores/BaseStore'
import { handleShareLink } from './ClaimFlowShareLink.handlers'
import type { ClaimFlowUtilityBarTagItem } from './ClaimFlowUtilityBarTags'

const ENCOUNTERS_TRANS_BASE = 'routes.claimFlow.2.tabs.encounters' as const
const ENCOUNTER_STATUS_TRANS_BASE = `${ENCOUNTERS_TRANS_BASE}.status` as const
const ENCOUNTERS_ACTIONS_TRANS_BASE =
  `${ENCOUNTERS_TRANS_BASE}.rowActionsMenu` as const
const TRANS_BASE = 'routes.claimFlow.2.encounterDetails.utilityBar' as const

function resolveEncounterStatusTagItem(
  t: UseTypedI18n['t'],
  encounterStatus: EncounterDomain.EncounterStatus
): ClaimFlowUtilityBarTagItem {
  return match(encounterStatus)
    .with('created', () => ({
      id: 'encounter-status',
      label: t(`${ENCOUNTER_STATUS_TRANS_BASE}.created`),
      variant: 'outline' as const
    }))
    .with('approved', () => ({
      id: 'encounter-status',
      label: t(`${ENCOUNTER_STATUS_TRANS_BASE}.approved`),
      variant: 'success' as const
    }))
    .with('submitted', () => ({
      id: 'encounter-status',
      label: t(`${ENCOUNTER_STATUS_TRANS_BASE}.submitted`),
      variant: 'outline' as const
    }))
    .with('denied', () => ({
      id: 'encounter-status',
      label: t(`${ENCOUNTER_STATUS_TRANS_BASE}.denied`),
      variant: 'error' as const,
      isOutlined: true
    }))
    .with('mixed', () => ({
      id: 'encounter-status',
      label: t(`${ENCOUNTER_STATUS_TRANS_BASE}.mixed`),
      variant: 'active' as const
    }))
    .exhaustive()
}

function buildUtilityBarTagItems(
  t: UseTypedI18n['t'],
  encounterStatus: EncounterDomain.EncounterStatus | null,
  appealDeadline: string | null,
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

  if (encounterStatus) {
    items.push(resolveEncounterStatusTagItem(t, encounterStatus))
  }

  const appealDueDateLabel = appealDeadline
    ? dateFormatter(appealDeadline).display()
    : null
  if (!appealDueDateLabel) {
    return items
  }

  const daysUntilDue = resolveDaysUntilDueFromAppealDeadline(appealDeadline)
  const isAppealUrgent = isAppealDeadlineUrgent(daysUntilDue ?? undefined)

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

interface ClaimFlowEncounterDetailsUtilityBarProps {
  routeStore: BaseStore & {
    activeEncounterId?: string | null
    encounter: {
      id: string
      status: EncounterDomain.EncounterStatus
      appealDeadline?: string | null
      organizationName?: string | null
    } | null
    encounterTitle: string
    navigateBack: () => void
  }
}

/**
 * Utility bar for encounter details that encapsulates status/appeal tag rendering from store state.
 */
export const ClaimFlowEncounterDetailsUtilityBar = observer(
  function ClaimFlowEncounterDetailsUtilityBar({
    routeStore
  }: ClaimFlowEncounterDetailsUtilityBarProps) {
    const { t } = useTypedI18n()
    const copyableEncounterId =
      routeStore.activeEncounterId ?? routeStore.encounter?.id ?? ''
    const copyText: PageUtilityBarCopyText = routeStore.encounter?.id ?? {
      isLoading: true
    }
    const shareLinkHandler = handleShareLink(routeStore)
    const isShareLinkDisabled = !copyableEncounterId

    const utilityBarTagItems = buildUtilityBarTagItems(
      t,
      routeStore.encounter?.status ?? null,
      routeStore.encounter?.appealDeadline ?? null,
      routeStore.encounter?.organizationName ?? null
    )

    return (
      <PageUtilityBar
        title={routeStore.encounterTitle}
        copyText={copyText}
        onBack={() => {
          routeStore.navigateBack()
        }}
        afterTitleSlot={
          utilityBarTagItems.length > 0 ? (
            <BasicTagGroup
              items={utilityBarTagItems}
              aria-label={t(`${ENCOUNTERS_TRANS_BASE}.columns.status`)}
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
        menuAriaLabel={t(`${ENCOUNTERS_ACTIONS_TRANS_BASE}.tooltip`)}
        isMenuDisabled={isShareLinkDisabled}
      />
    )
  }
)

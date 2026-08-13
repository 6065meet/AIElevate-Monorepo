import { observer } from 'mobx-react-lite'
import { Divider, Paragraph } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { PolicyChangesEmptyState } from './PolicyChangesEmptyState'
import { PolicyChangesList } from './PolicyChangesList'
import { PolicyChangesSummary } from './PolicyChangesSummary'
import {
  POLICY_CHANGES_LIST_ID,
  POLICY_CHANGES_TRANS_BASE,
  PolicyChangesWidgetSelectors
} from './PolicyChangesWidget.constants'
import { PolicyChangesWidgetHeader } from './PolicyChangesWidgetHeader'

/**
 * "Policy Changes" sub-widget for the Key Updates section of the EmailDigestReportRoute.
 * Shows total new/updated policy counts and an itemized list of policy change entries.
 * Data is loaded at the route level before this component mounts.
 */
export const PolicyChangesWidget = observer(function PolicyChangesWidget() {
  const { emailDigestStore } = useStores()
  const { t, tPlural } = useTypedI18n()

  return (
    <div
      data-testid={PolicyChangesWidgetSelectors.container}
      className="email-digest-report-sub-widget overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
    >
      <PolicyChangesWidgetHeader />

      {emailDigestStore.hasPoliciesChanges ? (
        <>
          <PolicyChangesSummary />

          <Divider className="mx-6 w-auto" />
          <PolicyChangesList />

          {emailDigestStore.shouldShowPoliciesChangesPrintLimitNotice && (
            <Paragraph
              variant="caption"
              align="center"
              testId={PolicyChangesWidgetSelectors.policyPrintLimitNotice}
              className="px-6 pb-4 pt-2"
            >
              {emailDigestStore.policiesChangesPrintLimitNotice}
            </Paragraph>
          )}

          {emailDigestStore.shouldShowPoliciesChangesExpandToggle && (
            <div className="border-t border-gray-200 px-6 py-4">
              <button
                type="button"
                data-testid={PolicyChangesWidgetSelectors.policyShowMoreButton}
                onClick={() => emailDigestStore.togglePoliciesChangesExpanded()}
                aria-expanded={emailDigestStore.isPoliciesChangesExpanded}
                aria-controls={POLICY_CHANGES_LIST_ID}
                className="text-sm font-semibold text-token-warn-text hover:text-token-warn-text-strong transition-colors"
              >
                {emailDigestStore.isPoliciesChangesExpanded
                  ? t(`${POLICY_CHANGES_TRANS_BASE}.showLess`)
                  : tPlural(`${POLICY_CHANGES_TRANS_BASE}.showMore`, {
                      count:
                        emailDigestStore.policiesChangesCollapsedOverflowCount
                    })}
              </button>
            </div>
          )}
        </>
      ) : (
        <PolicyChangesEmptyState />
      )}
    </div>
  )
})

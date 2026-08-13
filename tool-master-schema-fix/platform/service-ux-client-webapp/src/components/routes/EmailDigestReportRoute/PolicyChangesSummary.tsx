import { RefreshCw, ShieldPlus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import {
  DisplayValue,
  Eyebrow,
  MetricValue,
  StyledIcon
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  POLICY_CHANGES_TRANS_BASE,
  PolicyChangesWidgetSelectors
} from './PolicyChangesWidget.constants'

/**
 * Summary metrics row for new and updated policy counts.
 */
export const PolicyChangesSummary = observer(function PolicyChangesSummary() {
  const { emailDigestStore } = useStores()
  const { t } = useTypedI18n()

  return (
    <div className="flex justify-center gap-12 px-6 py-5">
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-2">
          <StyledIcon color="warning" size="tiny">
            <ShieldPlus aria-hidden="true" />
          </StyledIcon>

          <DisplayValue
            value={emailDigestStore.policiesChangesNewPoliciesCount}
            render={count => (
              <MetricValue
                size="d3"
                testId={PolicyChangesWidgetSelectors.newPoliciesCount}
                className="text-token-base-text"
              >
                {t('common.unitsFull.count', { count })}
              </MetricValue>
            )}
          />
        </div>

        <Eyebrow testId={PolicyChangesWidgetSelectors.newPoliciesLabel}>
          {t(`${POLICY_CHANGES_TRANS_BASE}.newPolicies`)}
        </Eyebrow>
      </div>

      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-2">
          <StyledIcon color="warning" size="tiny">
            <RefreshCw aria-hidden="true" />
          </StyledIcon>

          <DisplayValue
            value={emailDigestStore.policiesChangesUpdatedCount}
            render={count => (
              <MetricValue
                size="d3"
                testId={PolicyChangesWidgetSelectors.updatedPoliciesCount}
                className="text-token-base-text"
              >
                {t('common.unitsFull.count', { count })}
              </MetricValue>
            )}
          />
        </div>

        <Eyebrow testId={PolicyChangesWidgetSelectors.updatedPoliciesLabel}>
          {t(`${POLICY_CHANGES_TRANS_BASE}.policyUpdates`)}
        </Eyebrow>
      </div>
    </div>
  )
})

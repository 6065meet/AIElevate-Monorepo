import { ShieldCheck } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import {
  DisplayValue,
  Eyebrow,
  Heading,
  Paragraph,
  StyledIcon
} from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  POLICY_CHANGES_TRANS_BASE,
  PolicyChangesWidgetSelectors
} from './PolicyChangesWidget.constants'

/**
 * Header block for the Policy Changes widget.
 */
export const PolicyChangesWidgetHeader = observer(
  function PolicyChangesWidgetHeader() {
    const { emailDigestStore } = useStores()
    const { t } = useTypedI18n()

    return (
      <div className="flex items-center gap-3 bg-yellow-50 px-6 py-4">
        <StyledIcon color="warning" size="small">
          <ShieldCheck aria-hidden="true" />
        </StyledIcon>

        <div className="flex-1">
          <Heading
            level={3}
            variant="h6"
            className="font-bold"
            testIdKey={PolicyChangesWidgetSelectors.cardTitleKey}
          >
            {t(`${POLICY_CHANGES_TRANS_BASE}.cardTitle`)}
          </Heading>

          <Paragraph
            data-testid={PolicyChangesWidgetSelectors.subtitle}
            tone="subtle"
            variant="sub-text"
          >
            {emailDigestStore.policyChangesSubtitle}
          </Paragraph>
        </div>

        <DisplayValue
          value={
            emailDigestStore.hasPoliciesChanges
              ? emailDigestStore.policiesChangesTotalNewChanges
              : null
          }
          fallback={null}
          render={total => (
            <div className="text-right">
              <p
                data-testid={PolicyChangesWidgetSelectors.totalNewChanges}
                className="text-xl font-bold text-token-base-text"
              >
                {t('common.unitsFull.count', { count: total })}
              </p>

              <Eyebrow
                testId={PolicyChangesWidgetSelectors.totalNewChangesLabel}
              >
                {t(`${POLICY_CHANGES_TRANS_BASE}.newChanges`)}
              </Eyebrow>
            </div>
          )}
        />
      </div>
    )
  }
)

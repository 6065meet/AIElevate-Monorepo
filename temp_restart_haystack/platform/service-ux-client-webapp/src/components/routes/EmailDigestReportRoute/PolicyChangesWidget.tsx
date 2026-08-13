import { RefreshCw, ShieldCheck, ShieldPlus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { DisplayValue, Heading, Paragraph } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { PolicyChangesEmptyState } from './PolicyChangesEmptyState'

const TRANS_BASE = 'routes.emailDigestReport.policyChanges' as const
const Selectors = TestSelectors.webapp.PolicyChangesWidgetSelectors

/**
 * "Policy Changes" sub-widget for the Key Updates section of the EmailDigestReportRoute.
 * Shows total new/updated policy counts and an itemized list of policy change entries.
 * Data is loaded at the route level before this component mounts.
 */
export const PolicyChangesWidget = observer(function PolicyChangesWidget() {
  const { emailDigestStore, rootStore } = useStores()
  const { t } = rootStore.i18nHelpers

  return (
    <div
      data-testid={Selectors.container}
      className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
    >
      {/* Card header: yellow tint, shield icon, title + subtitle, total new changes badge */}
      <div className="flex items-center gap-3 bg-yellow-50 px-6 py-4">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-yellow-100">
          <ShieldCheck aria-hidden="true" className="h-5 w-5 text-yellow-700" />
        </div>
        <div className="flex-1">
          <Heading
            level={3}
            variant="h6"
            className="font-bold text-gray-900"
            testIdKey={Selectors.cardTitleKey}
          >
            {t(`${TRANS_BASE}.cardTitle`)}
          </Heading>
          <Paragraph data-testid={Selectors.subtitle} className="text-gray-500">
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
                data-testid={Selectors.totalNewChanges}
                className="text-xl font-bold text-gray-900"
              >
                {t('common.unitsFull.count', { count: total })}
              </p>
              <p
                data-testid={Selectors.totalNewChangesLabel}
                className="text-xs font-semibold uppercase tracking-wide text-gray-500"
              >
                {t(`${TRANS_BASE}.newChanges`)}
              </p>
            </div>
          )}
        />
      </div>

      {/* Summary row, list, and footer — or empty state */}
      {emailDigestStore.hasPoliciesChanges ? (
        <>
          {/* Summary row: new policies + policy updates counts */}
          <div className="flex justify-center gap-12 px-6 py-5">
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-yellow-100">
                  <ShieldPlus
                    aria-hidden="true"
                    className="h-4 w-4 text-yellow-700"
                  />
                </div>
                <DisplayValue
                  value={emailDigestStore.policiesChangesNewPoliciesCount}
                  render={count => (
                    <span
                      data-testid={Selectors.newPoliciesCount}
                      className="text-2xl font-bold text-gray-900"
                    >
                      {t('common.unitsFull.count', { count })}
                    </span>
                  )}
                />
              </div>
              <p
                data-testid={Selectors.newPoliciesLabel}
                className="text-xs font-semibold uppercase tracking-wide text-gray-500"
              >
                {t(`${TRANS_BASE}.newPolicies`)}
              </p>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-yellow-100">
                  <RefreshCw
                    aria-hidden="true"
                    className="h-4 w-4 text-yellow-700"
                  />
                </div>
                <DisplayValue
                  value={emailDigestStore.policiesChangesUpdatedCount}
                  render={count => (
                    <span
                      data-testid={Selectors.updatedPoliciesCount}
                      className="text-2xl font-bold text-gray-900"
                    >
                      {t('common.unitsFull.count', { count })}
                    </span>
                  )}
                />
              </div>
              <p
                data-testid={Selectors.updatedPoliciesLabel}
                className="text-xs font-semibold uppercase tracking-wide text-gray-500"
              >
                {t(`${TRANS_BASE}.policyUpdates`)}
              </p>
            </div>
          </div>

          {/* Divider */}
          <hr className="mx-6 border-gray-200" />

          {/* Policy list */}
          <ul className="divide-y divide-gray-200 px-6">
            {emailDigestStore.policiesChanges.map(policy => (
              <li
                key={policy.policy_id}
                data-testid={Selectors.policyRow}
                data-testid-key={String(policy.policy_id)}
                className="py-4"
              >
                <div className="mb-1 flex items-center gap-2">
                  <span
                    data-testid={Selectors.policyTypeBadge}
                    data-testid-key={String(policy.policy_id)}
                    className="rounded bg-yellow-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-yellow-800"
                  >
                    {t(`${TRANS_BASE}.typeBadge.${policy.type}`)}
                  </span>
                  <p
                    data-testid={Selectors.policyName}
                    data-testid-key={String(policy.policy_id)}
                    className="text-sm font-semibold text-gray-900"
                  >
                    {policy.name}
                  </p>
                </div>
                <p
                  data-testid={Selectors.policyDescription}
                  data-testid-key={String(policy.policy_id)}
                  className="line-clamp-2 text-sm text-gray-500"
                >
                  {policy.description}
                </p>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <PolicyChangesEmptyState />
      )}
    </div>
  )
})

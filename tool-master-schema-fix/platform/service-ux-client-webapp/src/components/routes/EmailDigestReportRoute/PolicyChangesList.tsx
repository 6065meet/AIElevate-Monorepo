import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { PolicyChangeRow } from './PolicyChangeRow'
import { POLICY_CHANGES_LIST_ID } from './PolicyChangesWidget.constants'

/**
 * Visible policy-change rows for the Policy Changes widget.
 */
export const PolicyChangesList = observer(function PolicyChangesList() {
  const { emailDigestStore } = useStores()

  return (
    <ul id={POLICY_CHANGES_LIST_ID} className="divide-y divide-gray-200 px-6">
      {emailDigestStore.visiblePoliciesChanges.map(policy => (
        <PolicyChangeRow key={policy.policyId} policy={policy} />
      ))}
    </ul>
  )
})

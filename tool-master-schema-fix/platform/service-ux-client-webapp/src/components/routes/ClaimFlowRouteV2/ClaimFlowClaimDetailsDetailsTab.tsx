import { observer } from 'mobx-react-lite'
import { useEffect, useMemo } from 'react'
import { ClaimFlowClaimDetailsDetailsTabCards } from '@/src/components/routes/ClaimFlowRouteV2/ClaimFlowClaimDetailsDetailsTabCards'
import { Loader } from '@/src/components/ui/Loader'
import { useStores } from '@/src/hooks/useStores'
import { ClaimFlowClaimDetailsDetailsTabStore } from '@/src/stores/ClaimFlowClaimDetailsDetailsTabStore'
import type { ClaimFlowClaimDetailsRouteStore } from '@/src/stores/ClaimFlowClaimDetailsRouteStore'

interface ClaimFlowClaimDetailsDetailsTabProps {
  claimId: string
  routeStore: ClaimFlowClaimDetailsRouteStore
}

export default observer(function ClaimFlowClaimDetailsDetailsTab({
  claimId,
  routeStore
}: ClaimFlowClaimDetailsDetailsTabProps) {
  const { rootStore } = useStores()

  const tabStore = useMemo(
    () => new ClaimFlowClaimDetailsDetailsTabStore(rootStore, routeStore),
    [rootStore, routeStore]
  )

  useEffect(() => {
    void tabStore.loadTab(claimId)
  }, [claimId, tabStore])

  return (
    <Loader stores={tabStore.loader}>
      <ClaimFlowClaimDetailsDetailsTabCards routeStore={routeStore} />
    </Loader>
  )
})

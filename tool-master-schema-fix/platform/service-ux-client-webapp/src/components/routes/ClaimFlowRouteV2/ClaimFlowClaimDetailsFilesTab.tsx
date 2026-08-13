import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { ClaimFlowClaimDetailsFilesTabStore } from '@/src/stores/ClaimFlowClaimDetailsFilesTabStore'
import { ClaimFlowClaimDetailsFilesGrid } from './ClaimFlowClaimDetailsFilesGrid'
import { handleLoadTab } from './ClaimFlowClaimDetailsFilesTab.handlers'

interface ClaimFlowClaimDetailsFilesTabProps {
  claimId: string
}

export default observer(function ClaimFlowClaimDetailsFilesTab({
  claimId
}: ClaimFlowClaimDetailsFilesTabProps) {
  const { rootStore } = useStores()
  const [tabStore] = useState(
    () => new ClaimFlowClaimDetailsFilesTabStore(rootStore)
  )

  useEffect(() => {
    handleLoadTab(tabStore)(claimId)
  }, [claimId, tabStore])

  return <ClaimFlowClaimDetailsFilesGrid store={tabStore} />
})

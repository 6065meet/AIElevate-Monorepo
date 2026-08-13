import { useNavigate } from '@tanstack/react-router'
import type { ICellRendererParams } from 'ag-grid-community'
import { ExternalLink } from 'lucide-react'
import type { MouseEvent } from 'react'
import { Button, DisplayValue } from '@/service-design-system'
import MetricTag from '@/src/components/routes/ClaimFlowRoute/MetricTag'
import { AgGridCellContent } from '@/src/components/ui/AgGridCellContent/AgGridCellContent'
import { useStores } from '@/src/hooks/useStores'
import { getClaimDetailLocationByFlags } from '@/src/utils/claimFlowNavigation'
import type { TopClaim } from './TopClaimsTab.types'

// Custom cell renderer for Potential Revenue
export const PotentialRevenueCell = ({ data }: { data: TopClaim }) => {
  return (
    <AgGridCellContent verticalAlignment="middle" className="scale-[85%]">
      <MetricTag
        value={data.potentialRevenue}
        currency={true}
        variant="positive"
        iconVariant="trending-up"
      />
    </AgGridCellContent>
  )
}

// Custom cell renderer for action column - button that navigates to claim
export const ActionCell = (params: ICellRendererParams<TopClaim>) => {
  const navigate = useNavigate()
  const { rbacStore } = useStores()
  const data = params.data

  const handleClick = (e: MouseEvent) => {
    e.stopPropagation() // Prevent row click
    if (data?.uniqueId) {
      navigate(getClaimDetailLocationByFlags(data.uniqueId, rbacStore))
    }
  }

  return (
    <AgGridCellContent verticalAlignment="middle">
      <Button
        variant="ghost"
        size="icon"
        iconBefore={<ExternalLink size={16} />}
        onClick={handleClick}
        aria-label="Open claim details"
      />
    </AgGridCellContent>
  )
}

// Custom cell renderer for last processed date
export const LastProcessedCell = (params: { value?: string }) => {
  return params?.value ?? <DisplayValue name="date" />
}

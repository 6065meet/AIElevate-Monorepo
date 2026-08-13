import { useNavigate } from '@tanstack/react-router'
import type { ICellRendererParams } from 'ag-grid-community'
import { ExternalLink } from 'lucide-react'
import type { MouseEvent } from 'react'
import { Button } from '@/service-design-system'
import MetricTag from '@/src/components/routes/ClaimFlowRoute/MetricTag'
import { AgGridCellContent } from '@/src/components/ui/AgGridCellContent/AgGridCellContent'
import { UndefinedValueDisplay } from '@/src/components/ui/UndefinedValueDisplay'
import { ROUTES } from '@/src/routes/config/routeConstants'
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
  const data = params.data

  const handleClick = (e: MouseEvent) => {
    e.stopPropagation() // Prevent row click
    if (data?.uniqueId) {
      navigate({
        to: ROUTES.CLAIM_FLOW,
        params: { id: data.uniqueId }
      })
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
  return params?.value ?? <UndefinedValueDisplay name="date" />
}

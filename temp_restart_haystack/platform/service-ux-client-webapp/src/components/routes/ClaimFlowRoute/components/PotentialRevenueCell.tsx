import { AgGridCellContent } from '@/src/components/ui/AgGridCellContent'
import PotentialRevenueWithFinancialBreakdown from '@/src/components/ui/PotentialRevenueWithFinancialBreakdown'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'

interface PotentialRevenueCellProps {
  data: ClaimSummaryEntity
}

export const PotentialRevenueCell = ({ data }: PotentialRevenueCellProps) => {
  return (
    <AgGridCellContent verticalAlignment="middle" className="scale-[85%]">
      <PotentialRevenueWithFinancialBreakdown amounts={data.totals} />
    </AgGridCellContent>
  )
}

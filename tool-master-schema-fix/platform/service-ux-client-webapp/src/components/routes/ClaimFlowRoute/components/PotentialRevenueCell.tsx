import { DataGridCellContent } from '@/src/components/ui/DataGridCellContent'
import PotentialRevenueWithFinancialBreakdown from '@/src/components/ui/PotentialRevenueWithFinancialBreakdown'
import type { ClaimSummaryEntity } from '@/src/entities/ClaimSummaryEntity'

interface PotentialRevenueCellProps {
  data: ClaimSummaryEntity
}

export const PotentialRevenueCell = ({ data }: PotentialRevenueCellProps) => {
  return (
    <DataGridCellContent verticalAlignment="middle" className="scale-[85%]">
      <PotentialRevenueWithFinancialBreakdown amounts={data.totals} />
    </DataGridCellContent>
  )
}

import {
  createPayerIconCellRenderer,
  type EntityWithPayerName
} from '@/src/components/ui/ContractPayers/createPayerIconCellRenderer'

export const ClaimFlowV2PayerCellRenderer =
  createPayerIconCellRenderer<EntityWithPayerName>({
    showUnknownFallback: true
  })

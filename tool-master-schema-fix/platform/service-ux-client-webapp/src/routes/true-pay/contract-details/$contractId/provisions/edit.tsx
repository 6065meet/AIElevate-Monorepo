import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/provisions/edit'
)({
  beforeLoad: ({ context, params }) => {
    context.rootStore.stores.contractsStore.editDrawer.initFromContractId(
      params.contractId
    )
  }
})

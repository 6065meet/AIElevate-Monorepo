import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute(
  '/true-pay/contract-details/$contractId/modifiers/edit'
)({
  beforeLoad: ({ context, params }) => {
    context.rootStore.stores.contractsStore.editDrawer.initFromContractId(
      params.contractId
    )
  }
})

import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/true-pay/contracts/$contractId/edit')({
  beforeLoad: ({ context, params }) => {
    context.rootStore.stores.contractsStore.editDrawer.initFromContractId(
      params.contractId
    )
  }
})

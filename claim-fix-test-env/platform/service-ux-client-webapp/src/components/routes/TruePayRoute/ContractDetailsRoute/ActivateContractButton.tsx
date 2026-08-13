import { Wand } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'

interface ActivateContractButtonProps {
  contractDetailsStore: ContractDetailsStore
}

export const ActivateContractButton = observer(
  ({ contractDetailsStore }: ActivateContractButtonProps) => {
    const { t } = useTypedI18n()
    const { toast } = useToast()
    const { userStore } = useStores()

    // Only show button if contract is in draft status
    if (!contractDetailsStore.shouldShowActivateButton) {
      return null
    }

    const handleActivate = async () => {
      // Show confirmation dialog
      const confirmed = await userStore.ui.showConfirm(
        t(
          'routes.truePay.contractDetails.contractId.activateContract.confirmationModal.description'
        ),
        {
          title: t(
            'routes.truePay.contractDetails.contractId.activateContract.confirmationModal.title'
          ),
          confirmLabel: t(
            'routes.truePay.contractDetails.contractId.activateContract.confirmationModal.confirm'
          ),
          confirmButtonProps: {
            variant: 'default',
            iconBefore: <Wand />
          },
          cancelLabel: t(
            'routes.truePay.contractDetails.contractId.activateContract.confirmationModal.cancel'
          )
        }
      )

      if (!confirmed) {
        return
      }

      // User confirmed, proceed with activation
      try {
        await contractDetailsStore.activateContract()

        toast({
          title: t(
            'routes.truePay.contractDetails.contractId.activateContract.toast.success.title'
          ),
          description: t(
            'routes.truePay.contractDetails.contractId.activateContract.toast.success.description'
          ),
          variant: 'success'
        })
      } catch (error) {
        // Error during activation
        toast({
          title: t(
            'routes.truePay.contractDetails.contractId.activateContract.toast.error.title'
          ),
          description: t(
            'routes.truePay.contractDetails.contractId.activateContract.toast.error.description'
          ),
          variant: 'destructive'
        })
      }
    }

    return (
      <Button variant="default" onPress={handleActivate} iconBefore={<Wand />}>
        {t('routes.truePay.contractDetails.contractId.activateContract.button')}
      </Button>
    )
  }
)

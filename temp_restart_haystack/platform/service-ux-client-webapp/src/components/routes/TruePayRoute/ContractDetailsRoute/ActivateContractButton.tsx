import { Wand } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.activateContract' as const
const TRANS_BASE_MODAL = `${TRANS_BASE}.confirmationModal` as const
const TRANS_BASE_TOAST = `${TRANS_BASE}.toast` as const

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
        userStore.ui.tReact(`${TRANS_BASE_MODAL}.description`, {
          contractName: contractDetailsStore.contractDetails?.contractName ?? ''
        }),
        {
          title: t(`${TRANS_BASE_MODAL}.title`),
          confirmLabel: t(`${TRANS_BASE_MODAL}.confirm`),
          confirmButtonProps: {
            variant: 'default',
            iconBefore: <Wand />,
            testIdKey:
              TestSelectors.pages.ContractDetailsRouteSelectors.activateButton
                .confirmButtonKey
          },
          cancelLabel: t(`${TRANS_BASE_MODAL}.cancel`),
          cancelButtonProps: {
            testIdKey:
              TestSelectors.pages.ContractDetailsRouteSelectors.activateButton
                .cancelButtonKey
          }
        }
      )

      if (!confirmed) {
        return
      }

      // User confirmed, proceed with activation
      try {
        await contractDetailsStore.activateContract()

        toast({
          title: t(`${TRANS_BASE_TOAST}.success.title`),
          description: t(`${TRANS_BASE_TOAST}.success.description`),
          variant: 'success'
        })
      } catch (error) {
        // Error during activation
        toast({
          title: t(`${TRANS_BASE_TOAST}.error.title`),
          description: t(`${TRANS_BASE_TOAST}.error.description`),
          variant: 'destructive'
        })
      }
    }

    return (
      <Button
        variant="default"
        onPress={handleActivate}
        iconBefore={<Wand />}
        testIdKey={
          TestSelectors.pages.ContractDetailsRouteSelectors.activateButton
            .buttonKey
        }
      >
        {t(`${TRANS_BASE}.button`)}
      </Button>
    )
  }
)

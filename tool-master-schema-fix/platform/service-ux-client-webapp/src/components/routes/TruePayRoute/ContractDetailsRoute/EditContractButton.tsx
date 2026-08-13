import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button } from '@/service-design-system'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { ContractDetailsStore } from '@/src/stores/ContractDetailsStore'
import { handleEditContract } from './ContractDetailsRoute.handlers'

interface EditContractButtonProps {
  contractDetailsStore: ContractDetailsStore
}

export const EditContractButton = observer(
  ({ contractDetailsStore }: EditContractButtonProps) => {
    const { t } = useTypedI18n()
    const { contractsStore } = useStores()
    const contractDetails = contractDetailsStore.contractDetails

    if (!contractDetails || !contractsStore.allow(contractDetails, 'edit')) {
      return null
    }

    const onEditContract = handleEditContract(contractsStore, contractDetails)

    return (
      <Button
        variant="ghost"
        onPress={onEditContract}
        iconBefore={<StandardIcon type="edit" />}
        testIdKey={
          TestSelectors.pages.ContractDetailsRouteSelectors.editContractButton
            .buttonKey
        }
      >
        {t('common.labels.edit')}
      </Button>
    )
  }
)

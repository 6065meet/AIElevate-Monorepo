import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { ContractAddFilterButton } from './ContractAddFilterButton'
import { ContractFilter } from './ContractFilter'

export const ContractFilterList = observer(() => {
  const { contractsStore } = useStores()

  return (
    <>
      {contractsStore.filterTypes.map(filterType => (
        <ContractFilter key={filterType} filterType={filterType} />
      ))}
      <div className="self-end">
        <ContractAddFilterButton />
      </div>
    </>
  )
})

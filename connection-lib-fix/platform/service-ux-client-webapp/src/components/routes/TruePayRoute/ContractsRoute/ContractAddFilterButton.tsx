import {
  BasicCheckbox,
  Button,
  Popover,
  PopoverDialog,
  PopoverTrigger
} from '@ailevate/design-system'
import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const ContractAddFilterButton = observer(() => {
  const { t } = useTypedI18n()
  const { contractsStore } = useStores()

  const showAddFilterButton = contractsStore.shouldShowAddFilterButton(
    contractsStore.rowData
  )

  if (!showAddFilterButton) {
    return null
  }

  return (
    <PopoverTrigger>
      <Button
        size="sm"
        variant="outline"
        className="px-2"
        iconBefore={<Plus className="h-4 w-4" />}
        aria-label={t('common.labels.addFilter')}
      />
      <Popover>
        <PopoverDialog>
          <div className="flex flex-col gap-2">
            {contractsStore.filterTypes.map(filterType => {
              if (
                !contractsStore.isFilterAllowed(
                  filterType,
                  contractsStore.rowData
                )
              ) {
                return null
              }

              return (
                <BasicCheckbox
                  key={filterType}
                  isSelected={contractsStore.visibleFilters[filterType]}
                  onChange={isSelected => {
                    contractsStore.updateVisibleFilter(filterType, isSelected)
                    // Show the column if the filter is being checked and the column is hidden
                    if (
                      isSelected &&
                      !contractsStore.columnVisibility[filterType]
                    ) {
                      contractsStore.setColumnVisibility(filterType, true)
                    }
                  }}
                >
                  {t(
                    `routes.truePay.contracts.columns.${filterType}.headerName`
                  )}
                </BasicCheckbox>
              )
            })}
          </div>
        </PopoverDialog>
      </Popover>
    </PopoverTrigger>
  )
})

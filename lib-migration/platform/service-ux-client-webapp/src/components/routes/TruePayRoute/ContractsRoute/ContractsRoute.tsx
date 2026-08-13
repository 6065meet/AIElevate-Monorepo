import { PageTitle } from '@ailevate/design-system'
import { Outlet, useLocation } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ContractsTable } from './ContractsTable'
import { ContractsToolbar } from './ContractsToolbar'
import { useContractsUrlState } from './hooks'

export default observer(function ContractsRoute() {
  const { t } = useTypedI18n()
  const location = useLocation()
  const { contractsStore } = useStores()

  // Check if we're on the exact contracts route (not a child route)
  const isExactRoute = location.pathname === '/true-pay/contracts'

  // Initialize URL state management
  useContractsUrlState({
    contractsStore
  })

  // Initialize store
  useEffect(() => {
    contractsStore.init()
  }, [contractsStore])

  if (!isExactRoute) {
    return <Outlet />
  }

  if (contractsStore.isLoading) {
    return (
      <div className="relative">
        <PageTitle>{t('routes.truePay.contracts.title')}</PageTitle>
        <div className="flex items-center justify-center py-8">
          <p>{t('routes.truePay.contracts.loading')}</p>
        </div>
      </div>
    )
  }

  if (contractsStore.error) {
    return (
      <div className="relative">
        <PageTitle>{t('routes.truePay.contracts.title')}</PageTitle>
        <div className="flex items-center justify-center py-8 text-destructive">
          <p>{t('routes.truePay.contracts.error')}</p>
        </div>
      </div>
    )
  }
  //
  return (
    <div className="flex flex-col h-full screen:overflow-auto p-1">
      <div className="h-full rounded-lg flex flex-col gap-4 flex-1 screen:overflow-auto mb-8 screen:p-4 bg-white dark:bg-[#3A3A3A] dark:text-[#F5F5F5]">
        <ContractsToolbar />

        <div className="flex-1 screen:overflow-auto">
          <ContractsTable />
        </div>
      </div>
    </div>
  )
})

import { useNavigate } from '@tanstack/react-router'
import { Plus } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { Button, TextField } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { ValidRoutePath } from '@/src/types/router'
import { ContractFilterList } from './ContractFilterList'

export const ContractsToolbar = observer(() => {
  const { t } = useTypedI18n()
  const { contractsStore, userStore } = useStores()
  const navigate = useNavigate()
  const createRoute: ValidRoutePath = ROUTES.TRUE_PAY_CREATE_CONTRACT

  const handleCreateContract = () => {
    navigate({ to: createRoute })
  }

  const canCreateContract = userStore.currentUserCanAccessRoute(createRoute)
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      {/* Left: Filters */}
      <div className="flex items-center gap-2">
        <ContractFilterList />
      </div>

      {/* Right: Search and Create Button */}
      <div className="flex items-center gap-4">
        <div className="relative">
          <TextField
            type="search"
            placeholder={t(
              'routes.truePay.contracts.toolbar.search.placeholder'
            )}
            value={contractsStore.search || ''}
            onChange={value => contractsStore.setSearch(value)}
            isHighlighted={!!contractsStore.search}
          />
        </div>
        {canCreateContract && (
          <Button
            variant="outline"
            subVariant="primary"
            size="md"
            iconBefore={<Plus className="h-4 w-4" />}
            onClick={handleCreateContract}
          >
            {t('routes.truePay.contracts.toolbar.createButton')}
          </Button>
        )}
      </div>
    </div>
  )
})

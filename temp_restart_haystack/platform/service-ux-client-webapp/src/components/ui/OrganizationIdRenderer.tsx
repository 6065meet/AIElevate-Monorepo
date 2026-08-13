import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { DisplayValue } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'

interface OrganizationIdsRendererProps {
  id: string
  fallback?: ReactNode
}

export const OrganizationIdRenderer = observer(
  ({ id, fallback }: OrganizationIdsRendererProps) => {
    const { organizationsStore } = useStores()
    const organization = organizationsStore.allOrganizations?.find(
      org => org.id === id
    )
    return organization?.name ?? <DisplayValue fallback={fallback} />
  }
)

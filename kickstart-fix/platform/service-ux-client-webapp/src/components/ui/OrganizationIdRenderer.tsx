import { observer } from 'mobx-react-lite'
import type { ReactNode } from 'react'
import { useStores } from '@/src/hooks/useStores'

interface OrganizationIdsRendererProps {
  id: string
  fallback?: ReactNode
}

export const OrganizationIdRenderer = observer(
  ({ id, fallback = '-' }: OrganizationIdsRendererProps) => {
    const { organizationFilterStore } = useStores()
    const organization = organizationFilterStore.allOrganizations?.find(
      org => org.id === id
    )
    return organization?.name || fallback
  }
)

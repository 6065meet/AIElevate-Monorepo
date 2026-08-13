import { createRoute, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { SecretForm } from '@/web/components/SecretForm'
import { useStores } from '@/web/hooks/useStores'
import { rootRoute } from '@/web/routes/__root'

/**
 * Page for creating a new secret.
 */
const NewSecretPage = observer(function NewSecretPage() {
  const navigate = useNavigate()
  const { secretsStore } = useStores()

  return (
    <SecretForm
      isSaving={secretsStore.isSaving}
      onSave={async payload => {
        await secretsStore.saveSecret(payload)
        await navigate({ to: '/' })
      }}
    />
  )
})

/**
 * Route configuration for the new secret page.
 */
export const newSecretRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/secret/new',
  component: NewSecretPage
})

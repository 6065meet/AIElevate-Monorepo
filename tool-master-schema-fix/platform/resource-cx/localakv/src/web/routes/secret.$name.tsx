import { createRoute, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { SecretForm } from '@/web/components/SecretForm'
import { useStores } from '@/web/hooks/useStores'
import { rootRoute } from '@/web/routes/__root'

/**
 * Editable secret state used by the edit page.
 */
type EditableSecret = {
  name: string
  value: string
}

/**
 * Page for editing and deleting an existing secret.
 */
const EditSecretPage = observer(function EditSecretPage() {
  const navigate = useNavigate()
  const { secretsStore } = useStores()
  const { name } = secretByNameRoute.useParams()
  const [secret, setSecret] = useState<EditableSecret | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  /**
   * Loads the secret referenced by route params.
   */
  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError(null)

      try {
        const response = await secretsStore.getSecret(name)

        if (!cancelled) {
          setSecret(response.secret)
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Failed to load secret'
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [name, secretsStore])

  if (loading) {
    return (
      <section className="panel state-box" aria-live="polite">
        <p className="state-title">Loading secret...</p>
        <p className="muted">Retrieving latest secret value and metadata.</p>
      </section>
    )
  }

  if (error || !secret) {
    return (
      <section className="panel state-box state-error" role="alert">
        <p className="state-title">Secret could not be loaded</p>
        <p className="error">{error || 'Secret not found'}</p>
      </section>
    )
  }

  return (
    <SecretForm
      initialName={secret.name}
      initialValue={secret.value}
      isSaving={secretsStore.isSaving}
      onBack={() => navigate({ to: '/' })}
      onSave={async payload => {
        await secretsStore.saveSecret(payload)
        await navigate({ to: '/' })
      }}
      onDelete={async secretName => {
        await secretsStore.deleteSecret(secretName)
        await navigate({ to: '/' })
      }}
    />
  )
})

/**
 * Route configuration for the secret detail page.
 */
export const secretByNameRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/secret/$name',
  component: EditSecretPage
})

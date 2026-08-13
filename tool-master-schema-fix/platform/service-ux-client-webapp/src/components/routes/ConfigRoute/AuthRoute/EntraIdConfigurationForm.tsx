import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { Button, TextField } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { handleEntraIdSubmit } from '@/src/components/routes/ConfigRoute/AuthRoute/handlers'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

/**
 * Inline form used to capture the Entra application credentials before enabling Microsoft login.
 */
export default observer(function EntraIdConfigurationForm() {
  const { authMethodStatusStore } = useStores()

  const { t } = useTypedI18n()
  const [tenantId, setTenantId] = useState('')
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [validationError, setValidationError] = useState(false)

  const authMethodStatus =
    authMethodStatusStore.getAuthMethodStatus('microsoft')

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!tenantId.trim() || !clientId.trim() || !clientSecret.trim()) {
      setValidationError(true)
      return
    }

    setValidationError(false)

    await handleEntraIdSubmit(authMethodStatusStore)({
      tenantId,
      clientId,
      clientSecret
    })
  }

  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={handleSubmit}
      noValidate
    >
      {/* --tokens-base-text-secondary never existed; base-text-50 is the real secondary-text token */}
      <p className="text-sm leading-[150%] text-token-base-text-50">
        <TypedTrans
          i18nKey="routes.config.status.entraIdForm.description"
          components={{
            perm: (
              <code className="bg-token-neutral-bg-50 px-1 rounded text-[0.9em]" />
            ),
            docLink: (
              // biome-ignore lint/a11y/useAnchorContent: Don't know why biome complains here
              <a
                aria-label="Configure Entra ID documentation"
                href="https://docs.ailevate.com/docs/setup-your-own-entra-app"
                target="_blank"
                rel="noopener noreferrer"
                className="text-token-button-link-mono-text underline hover:no-underline"
              />
            )
          }}
        />
      </p>

      <TextField
        value={tenantId}
        onChange={value => {
          setTenantId(String(value))
          setValidationError(false)
        }}
        label={t('routes.config.status.entraIdForm.tenantIdLabel')}
        isRequired
        isDisabled={authMethodStatus?.isLoading === true}
        aria-label={t('routes.config.status.entraIdForm.tenantIdLabel')}
      />

      <TextField
        value={clientId}
        onChange={value => {
          setClientId(String(value))
          setValidationError(false)
        }}
        label={t('routes.config.status.entraIdForm.clientIdLabel')}
        isRequired
        isDisabled={authMethodStatus?.isLoading === true}
        aria-label={t('routes.config.status.entraIdForm.clientIdLabel')}
      />

      <TextField
        type="password"
        value={clientSecret}
        onChange={value => {
          setClientSecret(String(value))
          setValidationError(false)
        }}
        label={t('routes.config.status.entraIdForm.clientSecretLabel')}
        isRequired
        isDisabled={authMethodStatus?.isLoading === true}
        aria-label={t('routes.config.status.entraIdForm.clientSecretLabel')}
      />

      {validationError ? (
        <p className="text-sm text-token-error-text">
          {t('routes.config.status.entraIdForm.fillAllFields')}
        </p>
      ) : null}

      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" isDisabled={authMethodStatus?.isLoading === true}>
          {t('routes.config.status.entraIdForm.submitLabel')}
        </Button>
        <Button
          type="button"
          variant="outline"
          onPress={() => authMethodStatusStore.setEntraFormVisible(false)}
        >
          {t('routes.config.status.entraIdForm.cancelLabel')}
        </Button>
      </div>
    </form>
  )
})

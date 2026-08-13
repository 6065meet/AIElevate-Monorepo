import { action } from 'mobx'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import type { AuthMethodStatusStore } from '@/src/stores/AuthMethodStatusStore'

type ToastFn = (opts: {
  title: string
  description: string
  variant: 'destructive' | 'success'
  testIdKey: string
  duration?: number
}) => void

type TFunc = (key: string, interpolations?: Record<string, unknown>) => string

/**
 * AuthCard toggle switch — enable/disable an auth method, or open the Entra form
 */
export const handleToggle = (
  store: AuthMethodStatusStore,
  cardId: LoginDomain.AuthenticationMethodId,
  cardName: string,
  toast: ToastFn,
  t: TFunc
) =>
  action(async () => {
    const status = store.getAuthMethodStatus(cardId)
    if (status?.isLoading) return

    const isActive = status?.active ?? false

    if (isActive && !store.canDisableMethod(cardId)) {
      toast({
        title: t('routes.config.status.errors.cannotDisableLastMethod.title'),
        description: t(
          'routes.config.status.errors.cannotDisableLastMethod.message'
        ),
        variant: 'destructive',
        testIdKey: 'cannot-disable-last-method'
      })
      return
    }

    if (isActive) {
      store.setPendingAction('disable', cardId)
      store.setConfirmDialogVisible(true)
      return
    }

    if (cardId === 'microsoft') {
      store.setEntraFormVisible(true)
      return
    }

    // Non-Microsoft card — enable directly
    await handleEnableAction(store, cardId, cardName, toast, t)()
  })

/**
 * Direct enable for non-Microsoft auth methods
 */
export const handleEnableAction = (
  store: AuthMethodStatusStore,
  cardId: LoginDomain.AuthenticationMethodId,
  cardName: string,
  toast: ToastFn,
  t: TFunc
) =>
  action(async () => {
    try {
      const success = await store.setAuthMethodActive(cardId, true)

      if (success) {
        toast({
          title: t('routes.config.status.success.enabledTitle', {
            method: cardName
          }),
          description: t('routes.config.status.success.enabledMessage', {
            method: cardName
          }),
          variant: 'success',
          testIdKey: 'auth-method-enabled'
        })
      } else {
        toast({
          title: t('routes.config.status.errors.cannotEnable.title'),
          description: t('routes.config.status.errors.cannotEnable.message'),
          variant: 'destructive',
          testIdKey: 'auth-method-enable-failed'
        })
      }
    } catch (error) {
      console.error('Error enabling auth method:', error)
      toast({
        title: t('routes.config.status.errors.cannotEnable.title'),
        description: t('routes.config.status.errors.cannotEnable.message'),
        variant: 'destructive',
        testIdKey: 'auth-method-enable-error'
      })
    }
  })

/**
 * Confirm disable dialog — persists the disable action to the backend
 */
export const handleConfirmAction = (
  store: AuthMethodStatusStore,
  cardId: LoginDomain.AuthenticationMethodId,
  cardName: string,
  toast: ToastFn,
  t: TFunc
) =>
  action(async () => {
    if (store.pendingAction !== 'disable') return

    store.setConfirmDialogVisible(false)

    try {
      const success = await store.setAuthMethodActive(cardId, false)

      if (success) {
        store.setEntraFormVisible(false)
        toast({
          title: t('routes.config.status.success.disabledTitle', {
            method: cardName
          }),
          description: t('routes.config.status.success.disabledMessage', {
            method: cardName
          }),
          variant: 'success',
          testIdKey: 'auth-method-disabled'
        })
      } else {
        toast({
          title: t('routes.config.status.errors.updateFailed.title'),
          description: t('routes.config.status.errors.updateFailed.message'),
          variant: 'destructive',
          testIdKey: 'auth-method-disable-failed'
        })
      }
    } catch (error) {
      console.error('Error disabling auth method:', error)
      toast({
        title: t('routes.config.status.errors.updateFailed.title'),
        description: t('routes.config.status.errors.updateFailed.message'),
        variant: 'destructive',
        testIdKey: 'auth-method-disable-error'
      })
    } finally {
      store.setPendingAction(null)
    }
  })

/**
 * Cancel disable dialog — resets the pending action without changes
 */
export const handleCancelAction = (store: AuthMethodStatusStore) =>
  action(() => {
    store.setConfirmDialogVisible(false)
    store.setPendingAction(null)
  })

/**
 * Entra configuration form submit — saves creds to AKV and opens the test tab
 */
export const handleEntraIdSubmit = (store: AuthMethodStatusStore) =>
  action(async (payload: LoginDomain.EntraIdConfigUpsertRequest) => {
    const saved = await store.saveEntraIdConfiguration(payload)
    if (!saved) return

    store.startEntraConnectionTest()
  })

/**
 * Reacts to Entra test completion — shows success/error toast and closes the form
 */
export const handleEntraTestCompletion = (
  store: AuthMethodStatusStore,
  cardId: LoginDomain.AuthenticationMethodId,
  cardName: string,
  toast: ToastFn,
  t: TFunc
) =>
  action(async () => {
    if (store.entraTestState === 'success') {
      store.resetEntraTestState()
      store.setEntraFormVisible(false)

      toast({
        title: t('routes.config.status.success.enabledTitle', {
          method: cardName
        }),
        description: t('routes.config.status.success.enabledMessage', {
          method: cardName
        }),
        variant: 'success',
        testIdKey: 'auth-method-enabled'
      })
    } else if (store.entraTestState === 'error') {
      const errorCode = store.entraTestError

      store.resetEntraTestState()

      const isMissingPermission = errorCode === 'missing_required_permissions'

      toast({
        title: isMissingPermission
          ? t('routes.config.status.entraIdForm.testErrorPermissionTitle')
          : t('routes.config.status.entraIdForm.testErrorTitle'),
        description: isMissingPermission
          ? t('routes.config.status.entraIdForm.testErrorPermissionDetails')
          : errorCode
            ? t('routes.config.status.entraIdForm.testErrorDetails', {
                details: errorCode
              })
            : t('routes.config.status.entraIdForm.testErrorMessage'),
        variant: 'destructive',
        testIdKey: 'entra-test-failed',
        duration: isMissingPermission ? Number.POSITIVE_INFINITY : undefined
      })
    }
  })

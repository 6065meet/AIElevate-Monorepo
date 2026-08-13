import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { AuthStatusRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { Switch } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { AuthMethodConfirmDialog } from './AuthMethodConfirmDialog'

interface AuthCardProps {
  card: {
    id: LoginDomain.AuthenticationMethodId
    name: string
    authType: string
    route: string
    active: boolean
  }
  testIdKey?: string
}

export default observer(function AuthCard({ card, testIdKey }: AuthCardProps) {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const { authMethodStatusStore } = useStores()
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [pendingAction, setPendingAction] = useState<
    'enable' | 'disable' | null
  >(null)

  const authMethodStatus = authMethodStatusStore.getAuthMethodStatus(card.id)
  const isActive = authMethodStatus?.active ?? card.active
  const isToggleDisabled = authMethodStatus?.isLoading

  const handleToggle = async () => {
    if (isToggleDisabled) return

    // Check if this would be disabling the last enabled method
    if (isActive && !authMethodStatusStore.canDisableMethod(card.id)) {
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

    // Only show confirmation dialog when disabling
    if (isActive) {
      setPendingAction('disable')
      setShowConfirmDialog(true)
    } else {
      // Directly enable without confirmation
      await handleEnableAction()
    }
  }

  const handleEnableAction = async () => {
    try {
      const success = await authMethodStatusStore.setAuthMethodActive(
        card.id,
        true
      )

      if (success) {
        toast({
          title: t('routes.config.status.success.enabledTitle', {
            method: card.name
          }),
          description: t('routes.config.status.success.enabledMessage', {
            method: card.name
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
  }

  const handleConfirmAction = async () => {
    if (!pendingAction || pendingAction !== 'disable') return

    setShowConfirmDialog(false)

    try {
      const success = await authMethodStatusStore.setAuthMethodActive(
        card.id,
        false
      )

      if (success) {
        toast({
          title: t('routes.config.status.success.disabledTitle', {
            method: card.name
          }),
          description: t('routes.config.status.success.disabledMessage', {
            method: card.name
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
      setPendingAction(null)
    }
  }

  const handleCancelAction = () => {
    setShowConfirmDialog(false)
    setPendingAction(null)
  }

  const disabledTextStyle =
    'text-[var(--tokens-button-primary-light-primary-disabled-text)] dark:text-[var(--text-disabled)]'
  const getTitleTextStyle = () =>
    isActive ? 'text-[var(--tokens-base-text)]' : disabledTextStyle
  const getAuthTypeTextStyle = () =>
    isActive
      ? 'text-[var(--tokens-success-base)] dark:text-[var(--tokens-success-medium)]'
      : disabledTextStyle

  return (
    <>
      <div
        data-testid={AuthStatusRouteSelectors.authCards.cardKey}
        data-testid-key={testIdKey}
        className="flex items-center justify-between p-4 rounded-[8px] bg-[var(--tokens-base-bg)] dark:bg-[#202124] border border-[var(--tokens-base-border)] dark:border-none"
      >
        <div className="flex flex-col flex-1">
          <span className="flex flex-col">
            <span
              data-testid={AuthStatusRouteSelectors.authCards.titleKey}
              data-testid-key={testIdKey}
              className={`font-sans text-[16px] font-[700] leading-[130%] tracking-[-0.144px] ${getTitleTextStyle()}`}
            >
              {card.name}
            </span>
            <span
              data-testid={AuthStatusRouteSelectors.authCards.protocolKey}
              data-testid-key={testIdKey}
              className={`mt-[6px] font-sans text-sm font-[500] leading-[150%] ${getAuthTypeTextStyle()}`}
            >
              {card.authType}
            </span>
          </span>
        </div>
        <span className="ml-4">
          <Switch
            data-testid={AuthStatusRouteSelectors.authCards.toggleKey}
            data-testid-key={testIdKey}
            isSelected={isActive}
            onChange={handleToggle}
            isDisabled={isToggleDisabled}
          />
        </span>
      </div>

      {/* Confirmation Dialog */}
      <AuthMethodConfirmDialog
        isOpen={showConfirmDialog}
        pendingAction={pendingAction}
        cardName={card.name}
        t={t}
        onCancel={handleCancelAction}
        onConfirm={handleConfirmAction}
      />
    </>
  )
})

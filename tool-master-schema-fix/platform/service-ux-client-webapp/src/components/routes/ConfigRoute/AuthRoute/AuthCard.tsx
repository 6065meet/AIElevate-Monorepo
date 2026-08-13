import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { AuthStatusRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { Switch } from '@/service-design-system'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { AuthMethodConfirmDialog } from './AuthMethodConfirmDialog'
import EntraIdConfigurationForm from './EntraIdConfigurationForm'
import {
  handleCancelAction,
  handleConfirmAction,
  handleEntraTestCompletion,
  handleToggle
} from './handlers'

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
  const { authMethodStatusStore: store } = useStores()

  const authMethodStatus = store.getAuthMethodStatus(card.id)
  const isActive = authMethodStatus?.active ?? card.active

  // ── Handlers ───────────────────────────────────────────────────────

  const onToggle = handleToggle(store, card.id, card.name, toast, t)

  const onEntraTestCompletion = handleEntraTestCompletion(
    store,
    card.id,
    card.name,
    toast,
    t
  )

  const onConfirmAction = handleConfirmAction(
    store,
    card.id,
    card.name,
    toast,
    t
  )

  const onCancelAction = handleCancelAction(store)

  // ── Watch test state ───────────────────────────────────────────────

  const prevTestStateRef = useRef<string>(store.entraTestState)
  useEffect(() => {
    const prev = prevTestStateRef.current
    prevTestStateRef.current = store.entraTestState

    if (
      prev === 'testing' &&
      (store.entraTestState === 'success' || store.entraTestState === 'error')
    ) {
      onEntraTestCompletion()
    }
  }, [store.entraTestState, onEntraTestCompletion])

  // Clean up on unmount — reset test state and hide the form
  // Must be a separate effect with empty deps so it only fires on true unmount
  useEffect(() => {
    return () => {
      store.resetEntraTestState()
      store.setEntraFormVisible(false)
    }
  }, [])

  // ── Styles ─────────────────────────────────────────────────────────

  const disabledTextStyle =
    'text-[var(--tokens-button-primary-light-primary-disabled-text)] dark:text-[var(--text-disabled)]'
  const getTitleTextStyle = () =>
    isActive ? 'text-token-base-text' : disabledTextStyle
  const getAuthTypeTextStyle = () =>
    isActive ? 'text-token-success-text' : disabledTextStyle

  return (
    <>
      <div
        data-testid={AuthStatusRouteSelectors.authCards.cardKey}
        data-testid-key={testIdKey}
        className="rounded-[8px] border border-token-base-border bg-token-base-card p-4 dark:border-none"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-1 flex-col">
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
              onChange={onToggle}
              isDisabled={authMethodStatus?.isLoading === true}
            />
          </span>
        </div>

        {store.entraFormVisible && card.id === 'microsoft' ? (
          <EntraIdConfigurationForm />
        ) : null}
      </div>

      <AuthMethodConfirmDialog
        isOpen={
          store.confirmDialogVisible && store.pendingActionCardId === card.id
        }
        pendingAction={store.pendingAction}
        cardName={card.name}
        t={t}
        onCancel={onCancelAction}
        onConfirm={onConfirmAction}
      />
    </>
  )
})

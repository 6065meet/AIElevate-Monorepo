import { X } from 'lucide-react'
import type React from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  Heading,
  LoadingAnimation,
  Paragraph
} from '@/service-design-system'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { StandardChargeCodeTypeRenderer } from '@/src/components/ui/StandardChargeCodeTypeRenderer'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import { StandardChargeDrawerActionsMenu } from './StandardChargeDrawerActionsMenu'
import { handleClose } from './StandardChargeDrawerLayout.handlers'

interface HeaderProps {
  isCreateMode: boolean
  isDuplicateMode: boolean
  isEditMode: boolean
  charge: ContractChargeEntity | null
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
  drawerStore: DrawerStore<ContractChargeEntity>
  t: (key: string) => string
}

/**
 * Common header structure to reduce duplication
 */
function HeaderWrapper({
  children,
  onClose,
  closeAriaLabel,
  testIdKey
}: {
  children: React.ReactNode
  onClose: () => void
  closeAriaLabel: string
  testIdKey: string
}) {
  return (
    <div
      className="flex items-center justify-between gap-2"
      data-testid={testIdKey}
    >
      {children}
      <div className="flex items-center gap-1 flex-shrink-0">
        <Button
          variant="ghost"
          size="icon"
          iconAfter={<X className="h-4 w-4" />}
          onPress={onClose}
          aria-label={closeAriaLabel}
          testIdKey={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
              .closeButtonKey
          }
        />
      </div>
    </div>
  )
}

export function DrawerHeader({
  isCreateMode,
  isDuplicateMode,
  isEditMode,
  charge,
  chargesStore,
  drawerStore,
  t
}: HeaderProps) {
  const closeAriaLabel = t(
    'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.close'
  )
  const onClose = () => handleClose(chargesStore, drawerStore)

  // Duplicate mode (shows different header than regular create mode)
  if (isDuplicateMode) {
    return (
      <HeaderWrapper
        onClose={onClose}
        closeAriaLabel={closeAriaLabel}
        testIdKey={
          TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
            .headerKey
        }
      >
        <div
          data-testid={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
              .duplicateModeHeaderKey
          }
          className="flex flex-col gap-1 flex-1 min-w-0"
        >
          <Heading level={2} variant="h5">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.duplicateMode.title'
            )}
          </Heading>
          <Paragraph>
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.duplicateMode.description'
            )}
          </Paragraph>
        </div>
      </HeaderWrapper>
    )
  }

  if (isCreateMode) {
    return (
      <HeaderWrapper
        onClose={onClose}
        closeAriaLabel={closeAriaLabel}
        testIdKey={
          TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
            .headerKey
        }
      >
        <div
          data-testid={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
              .createModeHeaderKey
          }
          className="flex flex-col gap-1 flex-1 min-w-0"
        >
          <Heading level={2} variant="h5">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.createMode.title'
            )}
          </Heading>
          <Paragraph>
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.createMode.description'
            )}
          </Paragraph>
        </div>
      </HeaderWrapper>
    )
  }

  if (isEditMode) {
    return (
      <HeaderWrapper
        onClose={onClose}
        closeAriaLabel={closeAriaLabel}
        testIdKey={
          TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
            .headerKey
        }
      >
        <div
          data-testid={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
              .editModeHeaderKey
          }
          className="flex flex-col gap-1 flex-1 min-w-0"
        >
          <Heading level={2} variant="h5">
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.editMode.title'
            )}
          </Heading>
          <Paragraph>
            {t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.editMode.description'
            )}
          </Paragraph>
        </div>
      </HeaderWrapper>
    )
  }

  if (charge) {
    return (
      <>
        <div
          className="flex items-center justify-between gap-2"
          data-testid={
            TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
              .headerKey
          }
        >
          <div
            data-testid={
              TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
                .viewModeHeaderKey
            }
            className="flex items-center gap-2 flex-1 min-w-0"
          >
            <StandardChargeCodeTypeRenderer
              codeType={charge.codeType}
              showIcon={true}
              iconSize={16}
            />
            <span className="text-muted-foreground">•</span>
            <Heading level={2} variant="h6">
              {charge.code || charge.id}
            </Heading>
            <span className="text-muted-foreground">•</span>
            <ContractPayerNameAndIcon
              payerId={charge.payerId}
              className="text-base font-medium"
            />
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {chargesStore && (
              <StandardChargeDrawerActionsMenu
                charge={charge}
                chargesStore={chargesStore}
                drawerStore={drawerStore}
              />
            )}
            <Button
              variant="ghost"
              size="icon"
              iconAfter={<X className="h-4 w-4" />}
              onPress={onClose}
              aria-label={closeAriaLabel}
              testIdKey={
                TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
                  .closeButtonKey
              }
            />
          </div>
        </div>
        {charge.description && <Paragraph>{charge.description}</Paragraph>}
      </>
    )
  }

  return null
}

export function LoadingState() {
  return (
    <div
      className="flex flex-col items-center justify-center h-full text-muted-foreground p-4"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
          .loadingStateKey
      }
    >
      <LoadingAnimation width="40px" />
    </div>
  )
}

interface ErrorStateProps {
  error: string
  drawerStore: DrawerStore<ContractChargeEntity>
  setError: (error: string | null) => void
  t: (key: string) => string
}

export function ErrorState({
  error,
  drawerStore,
  setError,
  t
}: ErrorStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center h-full text-muted-foreground p-4 gap-4"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
          .errorStateKey
      }
    >
      <Paragraph className="text-center">{error}</Paragraph>
      <Button
        variant="outline"
        onPress={() => {
          setError(null)
          drawerStore.close()
        }}
      >
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.close'
        )}
      </Button>
    </div>
  )
}

interface EmptyStateProps {
  drawerStore: DrawerStore<ContractChargeEntity>
  t: (key: string) => string
}

export function EmptyState({ drawerStore, t }: EmptyStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center h-full text-muted-foreground p-4 gap-4"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
          .emptyStateKey
      }
    >
      <Paragraph className="text-center">
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.errors.noChargeSelected'
        )}
      </Paragraph>
      <Button
        variant="outline"
        onPress={() => {
          drawerStore.close()
        }}
      >
        {t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.close'
        )}
      </Button>
    </div>
  )
}

import type React from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  Heading,
  LoadingSpinner,
  Paragraph,
  Skeleton
} from '@/service-design-system'
import { ContextHelp } from '@/src/components/ui/ContextHelp'
import { ContractPayerNameAndIcon } from '@/src/components/ui/ContractPayers/ContractPayerNameAndIcon'
import { StandardChargeCodeTypeRenderer } from '@/src/components/ui/StandardChargeCodeTypeRenderer'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { StandardChargeDetailStore } from '@/src/stores/StandardChargeDetailStore'
import { StandardChargeDrawerActionsMenu } from './StandardChargeDrawerActionsMenu'
import { handleClose } from './StandardChargeDrawerLayout.handlers'

interface HeaderProps {
  isCreateMode: boolean
  isDuplicateMode: boolean
  isEditMode: boolean
  detailStore: StandardChargeDetailStore
  drawerStore: DrawerStore<ContractChargeEntity>
  isLoading: boolean
  hasError: boolean
  currentTab?: 'summary' | 'top-claims'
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
          iconAfter={<StandardIcon type="close" />}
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

const SEPARATOR = <span className="text-token-base-text-50">•</span>

export function DrawerHeader({
  isCreateMode,
  isDuplicateMode,
  isEditMode,
  detailStore,
  drawerStore,
  isLoading,
  hasError,
  currentTab
}: HeaderProps) {
  const closeAriaLabel = drawerStore.t(
    'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.actions.close'
  )
  const onClose = () => handleClose(drawerStore)

  // Don't show header on error - let the content loader handle it
  if (hasError) {
    return (
      <HeaderWrapper
        onClose={onClose}
        closeAriaLabel={closeAriaLabel}
        testIdKey={
          TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
            .headerKey
        }
      >
        <div className="flex-1 min-w-0" />
      </HeaderWrapper>
    )
  }

  // Show skeleton while loading view mode data
  if (isLoading && !isCreateMode && !isEditMode && !isDuplicateMode) {
    return (
      <HeaderWrapper
        onClose={onClose}
        closeAriaLabel={closeAriaLabel}
        testIdKey={
          TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
            .headerKey
        }
      >
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Skeleton className="h-4 w-16" />
          {SEPARATOR}
          <Skeleton className="h-6 w-24" />
          {SEPARATOR}
          <Skeleton className="h-4 w-32" />
        </div>
      </HeaderWrapper>
    )
  }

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
            {drawerStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.duplicateMode.title'
            )}
          </Heading>
          <Paragraph variant="caption">
            {drawerStore.t(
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
            {drawerStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.createMode.title'
            )}
          </Heading>
          <Paragraph variant="caption">
            {drawerStore.t(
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
            {drawerStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.editMode.title'
            )}
          </Heading>
          <Paragraph variant="caption">
            {drawerStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.editMode.description'
            )}
          </Paragraph>
        </div>
      </HeaderWrapper>
    )
  }

  if (detailStore.charge) {
    const heading = detailStore.charge.code || detailStore.charge.id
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
              codeType={detailStore.charge.codeType}
              codeTypeClassName="truncate max-w-[10rem]"
              showTooltip
            />
            {SEPARATOR}
            <ContextHelp content={heading} className="truncate min-w-[4rem]">
              <Heading level={2} variant="h6" className="truncate">
                {heading}
              </Heading>
            </ContextHelp>
            {SEPARATOR}
            <ContractPayerNameAndIcon
              payerName={detailStore.charge.payerName}
              className="text-base font-medium truncate flex-1 min-w-[6rem]"
              showTooltip
            />
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <StandardChargeDrawerActionsMenu
              charge={detailStore.charge}
              drawerStore={drawerStore}
              currentTab={currentTab}
            />
            <Button
              variant="ghost"
              size="icon"
              iconAfter={<StandardIcon type="close" />}
              onPress={onClose}
              aria-label={closeAriaLabel}
              testIdKey={
                TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
                  .closeButtonKey
              }
            />
          </div>
        </div>
        {detailStore.charge.description && (
          <Paragraph
            className="max-h-[4rem] screen:overflow-auto"
            variant="caption"
          >
            {detailStore.charge.description}
          </Paragraph>
        )}
      </>
    )
  }

  return null
}

export function LoadingState() {
  return (
    <div
      className="flex flex-col items-center justify-center h-full text-token-base-text-50 p-4"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
          .loadingStateKey
      }
    >
      <LoadingSpinner width="40px" />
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
      className="flex flex-col items-center justify-center h-full text-token-base-text-50 p-4 gap-4"
      data-testid={
        TestSelectors.pages.ContractStandardChargesRouteSelectors.drawer
          .emptyStateKey
      }
    >
      <Paragraph align="center" variant="caption">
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

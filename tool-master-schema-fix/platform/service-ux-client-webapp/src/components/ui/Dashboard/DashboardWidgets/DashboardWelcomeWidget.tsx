import { observer } from 'mobx-react-lite'
import React, { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  ExternalLink,
  Heading,
  Link,
  Skeleton
} from '@/service-design-system'
import { TransTypedUnsafe } from '@/src/components/common/TypedTrans'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type { DashboardWelcomeWidgetStore } from '@/src/stores/DashboardStore'
import { DashboardCard, DashboardCardContent } from '../DashboardCard'
import { DashboardWelcomeRevenueCard } from './DashboardWelcomeRevenueCard'

export const DashboardWelcomeWidget = observer(
  ({
    widgetStore,
    isPrinting = false
  }: {
    widgetStore: DashboardWelcomeWidgetStore
    isPrinting?: boolean
  }) => {
    const { i18n } = useTypedI18n()
    const { dashboardStore, organizationsStore, rootStore } = useStores()
    const hasInitialLoadRef = useRef(false)

    // Track changes to date range, organization filters, and comparison range
    // and reload widget data when they change
    useEffect(() => {
      // use debounced load after initial load
      hasInitialLoadRef.current
        ? widgetStore.debouncedLoad()
        : widgetStore.load()
      if (!hasInitialLoadRef.current) hasInitialLoadRef.current = true
    }, [
      dashboardStore.dateRangeForStorage?.start,
      dashboardStore.dateRangeForStorage?.end,
      dashboardStore.comparisonRange?.start,
      dashboardStore.comparisonRange?.end,
      organizationsStore.ids?.join(','), // Convert array to string for dependency tracking
      rootStore.isStoresInitialized,
      widgetStore
    ])

    const welcomeMessageTitle = isPrinting ? undefined : (
      <div>
        <Heading
          testIdKey={
            TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
              .messageTitle
          }
          level={1}
          variant="h2"
          className="mb-6"
        >
          {widgetStore.isLoading || !widgetStore.entity ? (
            <Skeleton
              testIdKey={
                TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
                  .messageTitleSkeleton
              }
              className="h-12 w-full"
            />
          ) : (
            <TransTypedUnsafe
              i18nKey={
                i18n.exists(widgetStore.messageTitleTranslationKey)
                  ? widgetStore.messageTitleTranslationKey
                  : widgetStore.defaultTitleTranslationKey
              }
              values={widgetStore.messageTitleTokens}
            />
          )}
        </Heading>
      </div>
    )
    const displayIfNoDescriptionKey = null
    const welcomeMessageDescription = (
      <div
        data-testid={
          TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
            .messageDescription
        }
      >
        {widgetStore.isLoading || !widgetStore.entity ? (
          <Skeleton className="h-10 w-full" />
        ) : widgetStore.messageDescriptionTranslationKey ? (
          <TransTypedUnsafe
            i18nKey={widgetStore.messageDescriptionTranslationKey}
            values={widgetStore.messageDescriptionTokens}
          />
        ) : (
          displayIfNoDescriptionKey
        )}
      </div>
    )
    const mode = isPrinting ? 'print' : 'dashboard'
    const showButtonLoading = !isPrinting && widgetStore.isLoading
    const buttonsArray =
      isPrinting || widgetStore.isLoading || !widgetStore.entity
        ? null
        : widgetStore.getButtons(i18n)
    const createIcon = (iconType?: React.ElementType) =>
      iconType ? React.createElement(iconType) : undefined

    const buttons = showButtonLoading ? (
      <Skeleton className="h-10 w-[150px]" />
    ) : (
      buttonsArray && (
        <div className="flex flex-wrap gap-4 justify-start">
          {buttonsArray.map(
            ({
              label,
              isExternal,
              iconBeforeType,
              iconAfterType,
              ...props
            }) => {
              const iconBefore = createIcon(iconBeforeType)
              const iconAfter = createIcon(iconAfterType)
              if (!props.href)
                return (
                  <Button
                    key={props.key}
                    onClick={props.onClick}
                    variant={props.variant}
                    subVariant={props.subVariant}
                    iconBefore={iconBefore}
                    iconAfter={iconAfter}
                  >
                    {label}
                  </Button>
                )
              if (isExternal) {
                return (
                  <ExternalLink
                    key={props.key}
                    href={props.href}
                    variant={props.variant}
                    subVariant={props.subVariant}
                    iconBefore={iconBefore}
                    iconAfter={iconAfter}
                    testIdKey={props.testidKey}
                  >
                    {label}
                  </ExternalLink>
                )
              }
              return (
                <Link
                  key={props.key}
                  href={props.href}
                  variant={props.variant}
                  subVariant={props.subVariant}
                  iconBefore={iconBefore}
                  iconAfter={iconAfter}
                  testIdKey={props.testidKey}
                >
                  {label}
                </Link>
              )
            }
          )}
        </div>
      )
    )
    // Get the scenario-based test ID key for the card content
    const getCardContentScenarioKey = () => {
      const scenario = widgetStore.entity?.kpiWelcomeResponse?.messageType
      const scenarios =
        TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
          .cardContentScenarios

      if (!scenario) {
        return scenarios.loading
      }

      switch (scenario) {
        case 'no_ehr_connection':
          return scenarios.noEhrConnection
        case 'highest_claim':
          return scenarios.highestClaim
        case 'services_denial':
          return scenarios.servicesDenial
        case 'highest_service':
          return scenarios.highestService
        case 'high_confidence_claims':
          return scenarios.highConfidenceClaims
        default: {
          const _exhaustiveCheck: never = scenario
          return scenarios.loading
        }
      }
    }

    return (
      <DashboardCard
        className={cn('shadow-none bg-transparent border-none', {
          'pt-[2.5rem]': isPrinting
        })}
        testIdKey={
          TestSelectors.pages.DashboardRouteSelectors.widgets.welcome.card
        }
        mode={mode}
      >
        <DashboardCardContent
          className={cn({
            'p-0': isPrinting
          })}
        >
          <div
            className={cn('flex gap-4 p-2 flex-wrap', {
              'p-0 gap-6 flex-col-reverse': isPrinting
            })}
            data-testid={
              TestSelectors.pages.DashboardRouteSelectors.widgets.welcome
                .cardContent
            }
            data-testid-key={getCardContentScenarioKey()}
          >
            <div className="flex flex-col gap-2 flex-1 justify-between min-h-[10.375rem]">
              <div
                className={cn('flex flex-col gap-2', {
                  'text-lg': isPrinting
                })}
              >
                {welcomeMessageTitle}
                {welcomeMessageDescription}
              </div>
              {buttons}
            </div>
            <DashboardWelcomeRevenueCard
              widgetStore={widgetStore}
              isPrinting={isPrinting}
            />
          </div>
        </DashboardCardContent>
      </DashboardCard>
    )
  }
)

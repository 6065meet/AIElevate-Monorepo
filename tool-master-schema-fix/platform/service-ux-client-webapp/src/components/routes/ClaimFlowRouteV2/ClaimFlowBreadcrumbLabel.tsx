import { ClaimFlowRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { Skeleton, Stack } from '@/service-design-system'
import {
  type BreadcrumbLabelStore,
  LoaderBreadcrumbLabel
} from '@/src/components/navigation/LoaderBreadcrumbLabel'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  type ClaimFlowBreadcrumbKind,
  formatClaimFlowBreadcrumbIdValue,
  formatClaimFlowBreadcrumbPrefix
} from './claimFlowBreadcrumbLabels'

type BreadcrumbLabelStackProps = {
  component: 'div'
  direction: 'row'
  spacing: 0
  alignItems: 'baseline' | 'center'
}

const BREADCRUMB_RESOLVED_STACK_PROPS: BreadcrumbLabelStackProps = {
  component: 'div',
  direction: 'row',
  spacing: 0,
  alignItems: 'baseline'
}

const BREADCRUMB_LOADING_STACK_PROPS: BreadcrumbLabelStackProps = {
  component: 'div',
  direction: 'row',
  spacing: 0,
  alignItems: 'center'
}

interface ClaimFlowBreadcrumbLabelProps {
  kind: ClaimFlowBreadcrumbKind
  store: BreadcrumbLabelStore
  displayId?: string
  fallbackLabel?: string
  minLoadTime?: number
}

export default function ClaimFlowBreadcrumbLabel({
  kind,
  store,
  displayId,
  fallbackLabel,
  minLoadTime
}: ClaimFlowBreadcrumbLabelProps) {
  const { t } = useTypedI18n()
  const breadcrumbIdTestIdKey = formatTestIdKey(
    ClaimFlowRouteSelectors.breadcrumbIdKeyFormat,
    { kind }
  )

  const renderBreadcrumbLabel = (
    content: React.ReactNode,
    stackProps: BreadcrumbLabelStackProps = BREADCRUMB_RESOLVED_STACK_PROPS
  ) => <Stack {...stackProps}>{content}</Stack>

  const renderBreadcrumbIdDisplay = (
    content: React.ReactNode,
    stackProps: BreadcrumbLabelStackProps = BREADCRUMB_RESOLVED_STACK_PROPS
  ) => (
    <Stack
      {...stackProps}
      data-testid={ClaimFlowRouteSelectors.breadcrumbId}
      data-testid-key={breadcrumbIdTestIdKey}
    >
      {content}
    </Stack>
  )

  return (
    <LoaderBreadcrumbLabel
      store={store}
      displayId={displayId}
      fallbackLabel={fallbackLabel}
      minLoadTime={minLoadTime}
      renderResolvedLabel={displayId =>
        renderBreadcrumbLabel(
          <>
            <span>{formatClaimFlowBreadcrumbPrefix(t, kind)}</span>
            {renderBreadcrumbIdDisplay(
              formatClaimFlowBreadcrumbIdValue(displayId)
            )}
          </>
        )
      }
      renderLoadingLabel={() => (
        <>
          {renderBreadcrumbLabel(
            <>
              <span>{formatClaimFlowBreadcrumbPrefix(t, kind)}</span>
              {renderBreadcrumbIdDisplay(
                <Skeleton
                  aria-hidden="true"
                  className="h-6 w-[70px] shrink-0"
                />,
                BREADCRUMB_LOADING_STACK_PROPS
              )}
            </>,
            BREADCRUMB_LOADING_STACK_PROPS
          )}
          <span className="sr-only">{t('common.loading')}</span>
        </>
      )}
    />
  )
}

import type { ComponentProps, ReactNode } from 'react'
import { BasicTag, BasicTagGroup, DisplayValue } from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { OrganizationIdRenderer } from './OrganizationIdRenderer'

interface OrganizationIdsRendererProps {
  ids: string[] | string | undefined | null
  /** When provided, renders this label as a tag instead of the fallback when ids is empty. */
  allSelectedLabel?: string
  fallback?: ReactNode
  variant?: ComponentProps<typeof BasicTag>['variant']
  size?: ComponentProps<typeof BasicTag>['size']
  shape?: ComponentProps<typeof BasicTag>['shape']
  maxVisible?: number
  /** Replaces the default "+N" overflow span when maxVisible truncates the list. */
  overflowRenderer?: (hiddenCount: number) => ReactNode
}

export const OrganizationIdsRenderer = ({
  ids,
  allSelectedLabel,
  fallback,
  variant = 'light',
  size = 'micro',
  shape = 'pill',
  maxVisible,
  overflowRenderer
}: OrganizationIdsRendererProps) => {
  const { t } = useTypedI18n()
  const idsArray = Array.isArray(ids) ? ids : ids ? [ids] : []

  if (idsArray.length === 0 && allSelectedLabel !== undefined) {
    return (
      <div className="flex items-center h-full">
        <BasicTagGroup aria-label={t('common.labels.organizationIds')}>
          <BasicTag
            variant={variant}
            size={size}
            shape={shape}
            textValue={allSelectedLabel}
          >
            {allSelectedLabel}
          </BasicTag>
        </BasicTagGroup>
      </div>
    )
  }

  if (idsArray.length > 0) {
    const visibleIds =
      maxVisible !== undefined ? idsArray.slice(0, maxVisible) : idsArray
    const hiddenCount =
      maxVisible !== undefined ? idsArray.length - maxVisible : 0

    return (
      <div className="flex items-center h-full">
        <BasicTagGroup aria-label={t('common.labels.organizationIds')}>
          {visibleIds.map(id => (
            <BasicTag
              key={id}
              variant={variant}
              size={size}
              shape={shape}
              textValue={id ?? fallback}
            >
              <OrganizationIdRenderer id={id} fallback={fallback} />
            </BasicTag>
          ))}
        </BasicTagGroup>
        {hiddenCount > 0 &&
          (overflowRenderer ? (
            overflowRenderer(hiddenCount)
          ) : (
            <span className="ml-1 text-sm font-medium leading-[150%]">
              +{hiddenCount}
            </span>
          ))}
      </div>
    )
  }
  return <DisplayValue fallback={fallback} />
}

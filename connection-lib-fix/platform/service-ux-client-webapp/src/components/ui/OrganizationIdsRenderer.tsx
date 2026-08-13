import { BasicTag, BasicTagGroup } from '@ailevate/design-system'
import type { ComponentProps, ReactNode } from 'react'
import { OrganizationIdRenderer } from './OrganizationIdRenderer'

interface OrganizationIdsRendererProps {
  ids: string[] | string | undefined | null
  fallback?: ReactNode
  variant?: ComponentProps<typeof BasicTag>['variant']
  size?: ComponentProps<typeof BasicTag>['size']
  shape?: ComponentProps<typeof BasicTag>['shape']
  maxVisible?: number
}

export const OrganizationIdsRenderer = ({
  ids,
  fallback = '-',
  variant = 'light',
  size = 'micro',
  shape = 'pill',
  maxVisible
}: OrganizationIdsRendererProps) => {
  const idsArray = Array.isArray(ids) ? ids : ids ? [ids] : []
  if (idsArray.length > 0) {
    const visibleIds =
      maxVisible !== undefined ? idsArray.slice(0, maxVisible) : idsArray
    const hiddenCount =
      maxVisible !== undefined ? idsArray.length - maxVisible : 0

    return (
      <div className="flex items-center h-full">
        <BasicTagGroup>
          {visibleIds.map(id => (
            <BasicTag key={id} variant={variant} size={size} shape={shape}>
              <OrganizationIdRenderer id={id} fallback={fallback} />
            </BasicTag>
          ))}
        </BasicTagGroup>
        {hiddenCount > 0 && (
          <span className="ml-1 text-sm font-medium leading-[150%]">
            +{hiddenCount}
          </span>
        )}
      </div>
    )
  }
  return fallback
}

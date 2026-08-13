import { MoreVerticalIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Grid } from '@/service-design-system/components/current/layout/Grid'
import { BasicMenu } from '@/service-design-system/components/current/menus/BasicMenu'
import { useActionMenuTranslations } from '@/service-design-system/lib/translations'
import type { ActionMenuAlignment } from './types'

export interface ActionMenuProps {
  children: ReactNode
  align?: ActionMenuAlignment
  ariaLabel?: string
  tooltipContent?: ReactNode
  testId?: string
  testIdKey?: string
}

export function ActionMenu({
  children,
  align = 'center',
  ariaLabel,
  tooltipContent,
  testId,
  testIdKey
}: ActionMenuProps) {
  const { translations } = useActionMenuTranslations()
  const resolvedAriaLabel = ariaLabel ?? translations.ariaLabel ?? 'Actions'

  return (
    <Grid container justifyContent={align} fullWidth>
      <BasicMenu
        ariaLabel={resolvedAriaLabel}
        icon={<MoreVerticalIcon size={16} />}
        variant="ghost"
        size="sm"
        testId={testId}
        testIdKey={testIdKey}
        tooltip={
          tooltipContent
            ? {
                content: tooltipContent
              }
            : undefined
        }
      >
        {children}
      </BasicMenu>
    </Grid>
  )
}

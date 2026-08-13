import type { ComponentProps } from 'react'
import type { BasicTag } from '@/service-design-system'

export type ClaimFlowBasicTagVariant = NonNullable<
  ComponentProps<typeof BasicTag>['variant']
>

export type ClaimFlowUtilityBarTagItem = {
  id: string
  label: string
  variant: ClaimFlowBasicTagVariant
  isOutlined?: boolean
  withClock?: boolean
}

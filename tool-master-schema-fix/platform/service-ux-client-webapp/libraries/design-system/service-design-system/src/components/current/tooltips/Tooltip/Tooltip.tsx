import {
  TooltipTrigger as JollyTooltipTrigger,
  Tooltip,
  TooltipSurface
} from '@/service-design-system/components/ui/tooltip'

export interface TooltipProps
  extends React.ComponentPropsWithoutRef<typeof Tooltip> {}

// sometimes (like for Higher Order Components, or wrappers) storybook spits out hashes instead of the actual name
// setting a displayName is a workaround to get the actual name to show in the code view
const TooltipTrigger = Object.assign(JollyTooltipTrigger, {
  displayName: 'TooltipTrigger'
})

export interface TooltipTriggerProps
  extends React.ComponentPropsWithoutRef<typeof TooltipTrigger> {}

export interface TooltipSurfaceProps
  extends React.ComponentPropsWithoutRef<typeof TooltipSurface> {}

export { Tooltip, TooltipSurface, TooltipTrigger }

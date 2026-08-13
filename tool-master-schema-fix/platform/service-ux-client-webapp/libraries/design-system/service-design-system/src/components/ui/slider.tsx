import * as React from 'react'
import {
  Slider as AriaSlider,
  SliderOutput as AriaSliderOutput,
  type SliderOutputProps as AriaSliderOutputProps,
  type SliderProps as AriaSliderProps,
  SliderStateContext as AriaSliderStateContext,
  SliderThumb as AriaSliderThumb,
  type SliderThumbProps as AriaSliderThumbProps,
  SliderTrack as AriaSliderTrack,
  type SliderTrackProps as AriaSliderTrackProps,
  composeRenderProps
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { SliderSelectors } from '@/service-design-system/selectors/components'
import { labelVariants } from './field'

const SliderOutput = ({ className, ...props }: AriaSliderOutputProps) => (
  <AriaSliderOutput
    data-testid={SliderSelectors.value}
    className={cn(labelVariants(), className)}
    {...props}
  />
)

const Slider = ({
  className,
  orientation = 'horizontal',
  ...props
}: AriaSliderProps) => (
  <AriaSlider
    data-testid={SliderSelectors.container}
    className={composeRenderProps(className, className =>
      cn(
        'relative flex touch-none select-none items-center',
        {
          'h-full': orientation === 'vertical',
          'w-full': orientation === 'horizontal'
        },
        className
      )
    )}
    orientation={orientation}
    {...props}
  />
)

const SliderTrack = ({ className, ...props }: AriaSliderTrackProps) => (
  <AriaSliderTrack
    data-testid={SliderSelectors.track}
    className={composeRenderProps(className, (className, renderProps) =>
      cn(
        {
          'h-2 w-full': renderProps.orientation === 'horizontal',
          'h-full w-2': renderProps.orientation === 'vertical'
        },
        'relative grow rounded-full bg-secondary',
        /* Disabled */
        'data-[disabled]:opacity-50',
        className
      )
    )}
    {...props}
  />
)

const SliderFillTrack = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => {
  const state = React.useContext(AriaSliderStateContext)
  if (!state) {
    console.warn('SliderFillTrack must be used within a Slider')
    return null
  }
  const orientation = state.orientation === 'vertical' ? 'height' : 'width'
  return (
    <div
      style={{ [orientation]: `${state.getThumbPercent(0) * 100}%` }}
      className={cn(
        'absolute rounded-full bg-primary',
        {
          'h-full': state.orientation === 'horizontal',
          'w-full bottom-0': state.orientation === 'vertical'
        },
        className
      )}
      {...props}
    />
  )
}

const SliderThumb = ({ className, ...props }: AriaSliderThumbProps) => (
  <AriaSliderThumb
    data-testid={SliderSelectors.thumb}
    className={composeRenderProps(className, className =>
      cn(
        'left-1/2 top-1/2 block size-5 rounded-full border-2 border-primary bg-background ring-offset-background transition-colors',
        /* Disabled */
        'data-[disabled]:pointer-events-none',
        /* Focus Visible */
        'data-[focus-visible]:outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[focus-visible]:ring-offset-2',
        className
      )
    )}
    {...props}
  />
)

export { Slider, SliderTrack, SliderFillTrack, SliderThumb, SliderOutput }

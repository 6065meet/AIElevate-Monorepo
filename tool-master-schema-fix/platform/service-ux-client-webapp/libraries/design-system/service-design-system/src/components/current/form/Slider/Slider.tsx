import type React from 'react'
import type { SliderProps as AriaSliderProps } from 'react-aria-components'
import { Label } from '@/service-design-system/components/ui/field'
import {
  Slider as JollySlider,
  SliderFillTrack,
  SliderThumb,
  SliderTrack
} from '@/service-design-system/components/ui/slider'
import { cn } from '@/service-design-system/lib/utils'
import { SliderSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export interface SliderProps extends AriaSliderProps {
  leftLabel?: React.ReactNode | string
  rightLabel?: React.ReactNode | string
  className?: string
  /** Override the data-testid attribute with a specific value */
  testId?: string
  /** Override the data-testid-key attribute using a testIdKey */
  testIdKey?: string
}
const defaultLabelClass = 'flex w-3/5 flex-col items-start gap-[16px]'

export function Slider({
  minValue = 0,
  maxValue = 100,
  step = 5,
  leftLabel,
  rightLabel,
  className,
  testId,
  testIdKey,
  ...props
}: SliderProps) {
  const thisLabelClassName = cn(defaultLabelClass, className)

  return (
    <JollySlider
      data-testid={testId ?? SliderSelectors.container}
      data-testid-key={testIdKey}
      {...props}
      minValue={minValue}
      maxValue={maxValue}
      step={step}
      className={thisLabelClassName}
    >
      <SliderTrack
        data-testid={SliderSelectors.track}
        data-testid-key={testIdKey}
        className="bg-[#E4E4E4]"
      >
        <SliderFillTrack className="bg-[#00B1E5]" />
        <SliderThumb
          data-testid-key={testIdKey}
          className="border-[#00B1E5] bg-white"
        />
      </SliderTrack>
      {(leftLabel || rightLabel) && (
        <div
          className={
            rightLabel && !leftLabel
              ? 'flex w-full justify-end'
              : 'flex w-full justify-between'
          }
        >
          {leftLabel && (
            <Label
              data-testid={SliderSelectors.leftLabel}
              data-testid-key={testIdKey}
            >
              {leftLabel}
            </Label>
          )}
          {rightLabel && (
            <Label
              data-testid={SliderSelectors.rightLabel}
              data-testid-key={testIdKey}
            >
              {rightLabel}
            </Label>
          )}
        </div>
      )}
    </JollySlider>
  )
}

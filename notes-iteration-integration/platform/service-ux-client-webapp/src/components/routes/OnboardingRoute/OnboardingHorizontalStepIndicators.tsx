import { useEffect, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import CheckmarkInCircleIcon from '@/src/components/ui/CheckmarkInCircleIcon'
import type { OnboardingStepStatusEntity } from '@/src/entities/OnboardingStepStatusEntity'
import { cn } from '@/src/libs/utils'

interface OnboardingHorizontalStepIndicatorsProps {
  steps: OnboardingStepStatusEntity[]
  currentStep: OnboardingStepStatusEntity
  className?: string
  testIdKey?: string
}

interface LineSegment {
  id: string
  left: number
  width: number
  isCompleted: boolean
}

export const OnboardingHorizontalStepIndicators = ({
  steps,
  currentStep,
  className,
  testIdKey
}: OnboardingHorizontalStepIndicatorsProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [lineSegments, setLineSegments] = useState<LineSegment[]>([])

  const currentStepIndex = steps.findIndex(
    step => step.step === currentStep.step
  )

  useEffect(() => {
    if (!containerRef.current || steps.length <= 1) return

    const updateLineSegments = () => {
      const container = containerRef.current
      if (!container) return

      const iconElements = container.querySelectorAll('[data-step-icon]')
      if (iconElements.length < 2) return

      const containerRect = container.getBoundingClientRect()
      const segments: LineSegment[] = []

      // Create line segments between each pair of adjacent icons
      for (let i = 0; i < iconElements.length - 1; i++) {
        const currentIcon = iconElements[i] as HTMLElement
        const nextIcon = iconElements[i + 1] as HTMLElement

        const currentIconRect = currentIcon.getBoundingClientRect()
        const nextIconRect = nextIcon.getBoundingClientRect()

        // Calculate the center positions relative to the container
        const currentIconCenter =
          currentIconRect.left + currentIconRect.width / 2 - containerRect.left
        const nextIconCenter =
          nextIconRect.left + nextIconRect.width / 2 - containerRect.left

        // A segment is completed if the next step has been reached or both steps are completed
        // This means the line leading to the current step should be green
        const isNextStepReached = i + 1 <= currentStepIndex
        const isCurrentStepCompleted =
          i < currentStepIndex || steps[i].isCompleted
        const isNextStepCompleted =
          i + 1 < currentStepIndex || steps[i + 1].isCompleted
        const isCompleted =
          isNextStepReached || (isCurrentStepCompleted && isNextStepCompleted)

        segments.push({
          id: steps[i].step,
          left: currentIconCenter,
          width: nextIconCenter - currentIconCenter,
          isCompleted
        })
      }

      setLineSegments(segments)
    }

    // Initial calculation
    updateLineSegments()

    // Recalculate on resize
    const resizeObserver = new ResizeObserver(updateLineSegments)
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [steps.length, currentStepIndex])

  const renderStepIcon = (step: OnboardingStepStatusEntity, index: number) => {
    const isCurrent = step.step === currentStep.step
    const isPast = index < currentStepIndex
    const isFuture = index > currentStepIndex
    const isCompleted = step.isCompleted || isPast

    if (isCompleted) {
      return (
        <div className={cn({ 'opacity-50 grayscale': isFuture })}>
          <CheckmarkInCircleIcon checked={true} />
        </div>
      )
    }

    const Icon = step.icon
    return (
      <div
        className={cn(
          'rounded-full border p-3 transition-all border-[#252525] text-[#252525] dark:border-[#FFF] dark:text-[#FFF]',
          {
            'border-[#979797] text-[#979797] dark:border-[#555555] dark:text-[#555555]':
              isFuture,
            'opacity-50': isFuture
          }
        )}
      >
        <Icon className="w-4 h-4" />
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={cn('flex items-center justify-around relative', className)}
      data-testid={
        TestSelectors.webapp.OnboardingStepPagerSelectors
          .horizontalIndicatorsKey
      }
      data-testid-key={testIdKey}
    >
      {/* Connecting line segments */}
      {lineSegments.map((segment, segmentIndex) => {
        const isFutureSegment = segmentIndex >= currentStepIndex
        return (
          <div
            key={segment.id}
            className={cn(
              'absolute h-[2px] top-1/2 -translate-y-1/2 transition-colors',
              segment.isCompleted
                ? 'bg-[#077D56] dark:bg-[#077D56]'
                : 'bg-[#E0E0E0] dark:bg-[#404040]',
              { 'opacity-50 grayscale': isFutureSegment }
            )}
            style={{
              left: `${segment.left}px`,
              width: `${segment.width}px`
            }}
          />
        )
      })}

      {/* Step icons */}
      {steps.map((step, index) => (
        <div
          key={step.step}
          data-step-icon
          data-testid={
            TestSelectors.webapp.OnboardingStepPagerSelectors.stepIcon
          }
          data-testid-key={formatTestIdKey(
            TestSelectors.webapp.OnboardingStepPagerSelectors.stepIconKeyFormat,
            { step: step.step }
          )}
          className="relative z-10 bg-white dark:bg-[#1f2023] rounded-full"
        >
          {renderStepIcon(step, index)}
        </div>
      ))}
    </div>
  )
}

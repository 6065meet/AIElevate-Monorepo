import { useEffect, useRef, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { OnboardingRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { Heading } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import type { OnboardingStep as OnboardingStepType } from '@/src/entities/OnboardingStepEnum'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import CheckmarkInCircleIcon from '../../ui/CheckmarkInCircleIcon'
import { OnboardingStepNumberDisplay } from './OnboardingStepNumberDisplay'

const MutedSmallParagraph = ({
  children,
  className,
  testId,
  testIdKey
}: {
  children: React.ReactNode
  className?: string
  testId?: string
  testIdKey?: string
}) => {
  return (
    <p
      className={cn(
        'text-[0.875rem] leading-[150%] text-[#676767] dark:text-[#A0A0A0] font-medium',
        className
      )}
      data-testid={testId}
      data-testid-key={testIdKey}
    >
      {children}
    </p>
  )
}

const OnboardingStepTitle = ({
  children,
  level = 3,
  variant = 'h6',
  step
}: {
  children: React.ReactNode
  level?: 2 | 3 | 4 | 5 | 6
  variant?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  step: OnboardingStepType
}) => {
  return (
    <Heading
      level={level}
      variant={variant}
      data-testid={OnboardingRouteSelectors.stepTitle}
      data-testid-key={formatTestIdKey(
        OnboardingRouteSelectors.stepTitleKeyFormat,
        { step }
      )}
      className="text-[#252525] dark:text-[#FFF]"
    >
      {children}
    </Heading>
  )
}

const OnboardingStepDescription = ({
  children,
  step
}: {
  children: React.ReactNode
  step: OnboardingStepType
}) => {
  return (
    <MutedSmallParagraph
      testId={OnboardingRouteSelectors.stepDescription}
      testIdKey={formatTestIdKey(
        OnboardingRouteSelectors.stepDescriptionKeyFormat,
        { step }
      )}
    >
      {children}
    </MutedSmallParagraph>
  )
}

interface OnboardingStep {
  step: OnboardingStepType
  icon: React.ComponentType<{ className?: string }>
  isCompleted?: boolean
}

interface OnboardingStepsListProps {
  steps: OnboardingStep[]
  showDescriptions?: boolean
  showCompletedState?: boolean
  testId?: string
  testIdKey?: string
}

export const OnboardingStepsList = ({
  steps,
  showDescriptions = true,
  showCompletedState = false,
  testId,
  testIdKey
}: OnboardingStepsListProps) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const [lineStyle, setLineStyle] = useState<{
    top: number
    height: number
  } | null>(null)
  const { t } = useTypedI18n()

  useEffect(() => {
    if (!containerRef.current || steps.length <= 1) return

    const updateLinePosition = () => {
      const container = containerRef.current
      if (!container) return

      const iconElements = container.querySelectorAll('[data-step-icon]')
      if (iconElements.length < 2) return

      const firstIcon = iconElements[0] as HTMLElement
      const lastIcon = iconElements[iconElements.length - 1] as HTMLElement

      const containerRect = container.getBoundingClientRect()
      const firstIconRect = firstIcon.getBoundingClientRect()
      const lastIconRect = lastIcon.getBoundingClientRect()

      // Calculate the center positions relative to the container
      const firstIconCenter =
        firstIconRect.top + firstIconRect.height / 2 - containerRect.top
      const lastIconCenter =
        lastIconRect.top + lastIconRect.height / 2 - containerRect.top

      setLineStyle({
        top: firstIconCenter,
        height: lastIconCenter - firstIconCenter
      })
    }

    // Initial calculation
    updateLinePosition()

    // Recalculate on resize
    const resizeObserver = new ResizeObserver(updateLinePosition)
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [steps.length])

  const renderStepIcon = (step: OnboardingStep) => {
    if (showCompletedState || step.isCompleted) {
      return <CheckmarkInCircleIcon checked={true} />
    }

    return (
      <div className="rounded-full border p-2 text-[#B0B0B0] border-current bg-dialog-background">
        <step.icon className="w-[20px] h-[20px]" />
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      data-testid={
        testId ??
        TestSelectors.webapp.OnboardingCompletionDialogSelectors.stepsList
      }
      data-testid-key={testIdKey}
      className="w-full flex flex-col gap-3 relative"
    >
      {/* Connecting line */}
      {lineStyle && steps.length > 1 && (
        <div
          className="absolute left-[31px] w-[1px] bg-[#CACACA] dark:bg-[#CACACA] z-0"
          style={{
            top: `${lineStyle.top}px`,
            height: `${lineStyle.height}px`
          }}
        />
      )}

      {steps.map((step, index) => (
        <div
          key={step.step}
          data-testid={TestSelectors.webapp.OnboardingRouteSelectors.step}
          data-testid-key={formatTestIdKey(
            TestSelectors.webapp.OnboardingRouteSelectors.stepKeyFormat,
            { step: step.step }
          )}
          className="flex items-center gap-3 p-3 rounded-lg relative z-10"
        >
          <div
            data-step-icon
            className="relative"
            data-testid={TestSelectors.webapp.OnboardingRouteSelectors.stepIcon}
            data-testid-key={formatTestIdKey(
              TestSelectors.webapp.OnboardingRouteSelectors.stepIconKeyFormat,
              { step: step.step }
            )}
          >
            {renderStepIcon(step)}
          </div>
          <div className="flex flex-col items-start text-left">
            <OnboardingStepNumberDisplay number={index + 1} step={step.step} />
            <OnboardingStepTitle level={3} variant="h6" step={step.step}>
              {t(`routes.onboarding.steps.${step.step}.title`)}
            </OnboardingStepTitle>
            {showDescriptions && (
              <OnboardingStepDescription step={step.step}>
                <TypedTrans
                  i18nKey={`routes.onboarding.steps.${step.step}.welcomeDescription`}
                />
              </OnboardingStepDescription>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

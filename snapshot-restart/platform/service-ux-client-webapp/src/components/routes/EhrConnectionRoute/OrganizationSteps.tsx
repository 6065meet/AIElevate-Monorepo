import {
  CheckCircle2,
  FolderIcon,
  Hospital,
  ServerIcon,
  ThumbsUp
} from 'lucide-react'
import type React from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { TranslationKeysWithoutInterpolations } from '@/src/libs/i18n/types'

interface OrganizationStepsProps {
  currentStep: 'create' | 'connect' | 'file-share' | 'confirm'
  isEdit: boolean
  showFileShareStep?: boolean
  testId?: string
  testIdKey?: string
}

type StepStatus = 'current' | 'completed' | 'inactive'
type StepId = 'create' | 'connect' | 'file-share' | 'confirm'

interface StepConfig {
  id: StepId
  icon: typeof Hospital
  titleKey: TranslationKeysWithoutInterpolations
  stepNumber: number
}

const TRANS_BASE = 'routes.ehrConnection' as const

const OrganizationSteps: React.FC<OrganizationStepsProps> = ({
  currentStep,
  isEdit,
  showFileShareStep = false,
  testId,
  testIdKey
}) => {
  const { t } = useTypedI18n()
  const { organizationFilterStore } = useStores()

  const baseSteps: Omit<StepConfig, 'stepNumber'>[] = [
    {
      id: 'create' as const,
      icon: Hospital,
      titleKey: isEdit
        ? `${TRANS_BASE}.editOrganization.title`
        : `${TRANS_BASE}.createOrganization.steps.create.title`
    },
    {
      id: 'connect' as const,
      icon: ServerIcon,
      titleKey: `${TRANS_BASE}.createOrganization.steps.connect.title`
    },
    ...(showFileShareStep
      ? [
          {
            id: 'file-share' as const,
            icon: FolderIcon,
            titleKey:
              `${TRANS_BASE}.createOrganization.steps.file-share.title` as TranslationKeysWithoutInterpolations
          }
        ]
      : []),
    {
      id: 'confirm' as const,
      icon: ThumbsUp,
      titleKey: `${TRANS_BASE}.createOrganization.steps.confirm.title`
    }
  ]

  const steps: StepConfig[] = baseSteps.map((step, index) => ({
    ...step,
    stepNumber: index + 1
  }))

  const getStepStatus = (stepId: StepId): StepStatus => {
    const stepIndex = steps.findIndex(step => step.id === stepId)
    const currentIndex = steps.findIndex(step => step.id === currentStep)

    if (stepIndex < 0 || currentIndex < 0) return 'inactive'
    if (stepIndex === currentIndex) return 'current'
    if (stepIndex < currentIndex) return 'completed'
    return 'inactive'
  }

  const getStepClasses = (status: StepStatus) => {
    const baseClasses =
      'w-12 h-12 rounded-full flex items-center justify-center border-2'

    switch (status) {
      case 'current':
        return `${baseClasses} border-gray-800 bg-white dark:border-gray-300 dark:bg-dialog-background`
      case 'completed':
        return `${baseClasses} border-green-800 bg-green-100 dark:border-[#1f9948] dark:bg-[#343E37]`
      case 'inactive':
        return `${baseClasses} border-gray-300 bg-white dark:border-gray-500 dark:bg-dialog-background`
    }
  }

  const getIconClasses = (status: StepStatus) => {
    switch (status) {
      case 'current':
        return 'text-gray-800 dark:text-gray-300'
      case 'completed':
        return 'text-green-800 dark:text-green-600'
      case 'inactive':
        return 'text-gray-400 dark:text-gray-400'
    }
  }

  const getLabelClasses = (status: StepStatus) => {
    return status === 'completed' ? 'text-green-800 dark:text-green-500' : ''
  }

  const getProgressLineClasses = (isActive: boolean) => {
    return `h-[1px] flex-1 ${
      isActive
        ? 'bg-green-800 dark:bg-green-700/80'
        : 'bg-gray-300 dark:bg-gray-500'
    }`
  }

  const renderStepIcon = (step: StepConfig, status: StepStatus) => {
    const IconComponent = step.icon
    const iconClasses = getIconClasses(status)

    if (status === 'completed') {
      return <CheckCircle2 size={24} className={iconClasses} />
    }

    return <IconComponent size={22} className={iconClasses} />
  }

  const renderStep = (step: StepConfig) => {
    const status = getStepStatus(step.id)

    return (
      <div
        key={step.id}
        className="flex flex-col items-center relative z-10 w-32"
      >
        <div
          className={getStepClasses(status)}
          data-testid={
            TestSelectors.webapp.OrganizationStepsSelectors.stepIndicator
          }
          data-testid-key={TestSelectors.helpers.formatTestIdKey(
            TestSelectors.webapp.OrganizationStepsSelectors
              .stepIndicatorKeyFormat,
            { stepId: step.id }
          )}
        >
          {renderStepIcon(step, status)}
        </div>
      </div>
    )
  }

  const renderStepLabel = (step: StepConfig) => {
    const status = getStepStatus(step.id)
    const labelClasses = getLabelClasses(status)

    return (
      <div
        key={`label-${step.id}`}
        className="text-center w-32"
        data-testid={TestSelectors.webapp.OrganizationStepsSelectors.stepLabel}
        data-testid-key={TestSelectors.helpers.formatTestIdKey(
          TestSelectors.webapp.OrganizationStepsSelectors.stepLabelKeyFormat,
          { stepId: step.id }
        )}
      >
        <div
          className={`text-sm font-bold mb-1 ${labelClasses}`}
          data-testid={
            TestSelectors.webapp.OrganizationStepsSelectors.stepNumber
          }
          data-testid-key={TestSelectors.helpers.formatTestIdKey(
            TestSelectors.webapp.OrganizationStepsSelectors.stepNumberKeyFormat,
            { stepId: step.id }
          )}
        >
          {t('common.labels.step', { step: step.stepNumber })}
        </div>
        <div
          className={`text-xs whitespace-nowrap ${labelClasses}`}
          data-testid={TestSelectors.webapp.OrganizationStepsSelectors.stepName}
          data-testid-key={TestSelectors.helpers.formatTestIdKey(
            TestSelectors.webapp.OrganizationStepsSelectors.stepNameKeyFormat,
            { stepId: step.id }
          )}
        >
          {t(step.titleKey)}
        </div>
      </div>
    )
  }

  return (
    <div
      data-component-name="OrganizationSteps"
      data-file-path={organizationFilterStore.ui.debugFilePath(import.meta.url)}
      className="flex flex-col mb-8 w-full"
      data-testid={
        testId ?? TestSelectors.webapp.OrganizationStepsSelectors.container
      }
      data-testid-key={testIdKey}
    >
      <div className="flex items-center justify-between w-full relative">
        {/* Horizontal line connecting the steps — starts/ends at outer icon centers */}
        <div className="absolute top-1/2 left-16 right-16 h-[1px] transform -translate-y-1/2 z-0">
          <div className="flex w-full">
            {steps.slice(0, -1).map((step, i) => {
              const nextStep = steps[i + 1]
              return (
                <div
                  key={`line-${step.id}`}
                  className={getProgressLineClasses(
                    getStepStatus(nextStep.id) !== 'inactive'
                  )}
                />
              )
            })}
          </div>
        </div>

        {/* Step circles with icons */}
        <div className="flex justify-between w-full">
          {steps.map(renderStep)}
        </div>
      </div>

      {/* Step labels */}
      <div className="flex justify-between w-full mt-2">
        {steps.map(renderStepLabel)}
      </div>
    </div>
  )
}

export default OrganizationSteps

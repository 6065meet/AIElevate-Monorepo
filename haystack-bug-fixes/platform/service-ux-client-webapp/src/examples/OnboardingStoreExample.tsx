/**
 * Example usage of OnboardingStore in a React component
 * This file demonstrates how to use the OnboardingStore with MobX observer pattern
 */

import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import type { OnboardingStep } from '@/src/entities/OnboardingStepEnum'
import { useStores } from '../hooks/useStores' // Assuming this hook exists to access stores

// Example component showing how to use the OnboardingStore
export const OnboardingExample = observer(() => {
  const { onboardingStore } = useStores()

  // Load onboarding steps when component mounts
  useEffect(() => {
    onboardingStore.loadOnboardingSteps()
  }, [onboardingStore])

  const handleCompleteStep = async (stepName: OnboardingStep) => {
    try {
      await onboardingStore.completeStep(stepName)
      console.log(`Step ${stepName} completed successfully`)
    } catch (error) {
      console.error('Failed to complete step:', error)
    }
  }

  if (onboardingStore.isLoading) {
    return <div>Loading onboarding steps...</div>
  }

  if (onboardingStore.error) {
    return (
      <div>
        <p>Error: {onboardingStore.error}</p>
        <button type="button" onClick={() => onboardingStore.clearError()}>
          Clear Error
        </button>
        <button
          type="button"
          onClick={() => onboardingStore.loadOnboardingSteps()}
        >
          Retry
        </button>
      </div>
    )
  }

  if (onboardingStore.isCompleted) {
    return <div>🎉 All onboarding steps completed!</div>
  }

  return (
    <div>
      <h2>Onboarding Progress</h2>

      {onboardingStore.firstIncompleteStep && (
        <div>
          <p>Current step: {onboardingStore.firstIncompleteStep.step}</p>
          <button
            type="button"
            onClick={() =>
              onboardingStore.firstIncompleteStep &&
              handleCompleteStep(onboardingStore.firstIncompleteStep.step)
            }
          >
            Complete Current Step
          </button>
        </div>
      )}

      <h3>All Steps:</h3>
      <ul>
        {onboardingStore.steps.map(step => (
          <li key={step.step}>
            {step.step}: {step.isCompleted ? '✅ Completed' : '⏳ Pending'}
            {!step.isCompleted && (
              <button
                type="button"
                onClick={() => handleCompleteStep(step.step)}
                style={{ marginLeft: '10px' }}
              >
                Complete
              </button>
            )}
          </li>
        ))}
      </ul>

      <div>
        <p>
          Progress: {onboardingStore.steps.filter(s => s.isCompleted).length} /{' '}
          {onboardingStore.steps.length}
        </p>
      </div>
    </div>
  )
})

// Example of using store methods directly
export const useOnboardingActions = () => {
  const { onboardingStore } = useStores()

  return {
    loadSteps: () => onboardingStore.loadOnboardingSteps(),
    completeStep: (stepName: OnboardingStep) =>
      onboardingStore.completeStep(stepName),
    saveSteps: () => onboardingStore.saveOnboardingSteps(),
    clearError: () => onboardingStore.clearError(),

    // Computed values
    get isLoading() {
      return onboardingStore.isLoading
    },
    get error() {
      return onboardingStore.error
    },
    get isCompleted() {
      return onboardingStore.isCompleted
    },
    get firstIncompleteStep() {
      return onboardingStore.firstIncompleteStep
    },
    get steps() {
      return onboardingStore.steps
    }
  }
}

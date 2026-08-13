# OnboardingStore Documentation

## Overview

The `OnboardingStore` is a MobX store that manages the retrieval and saving of onboarding steps. It serves as the single source of truth for onboarding-related operations and only exposes entity objects, not raw data from the REST service. The store integrates with TanStack Query to provide caching, automatic retries, background refetching, and other query benefits.

## Features

- **Entity-based**: Only exposes `OnboardingWizardEntity` and `OnboardingStepStatusEntity` objects, never raw API data
- **TanStack Query integration**: Uses QueryClient for caching, retries, and query management
- **Centralized API calls**: All REST service calls are made through this store
- **MobX reactive**: Automatically triggers re-renders when state changes
- **Error handling**: Comprehensive error handling for API operations
- **Loading states**: Tracks loading state for better UX
- **Cache invalidation**: Automatically invalidates cache after mutations

## Constructor

The store requires a `QueryClient` instance to be passed to its constructor:

```typescript
const onboardingStore = new OnboardingStore(queryClient)
```

This is automatically handled in the `RootStore` where the QueryClient from the environment is passed in.

## Key Methods

### `loadOnboardingSteps(): Promise<void>`
Loads onboarding steps from the API using TanStack Query's `fetchQuery`. Benefits from caching and automatic error handling.

### `saveOnboardingSteps(): Promise<void>`
Saves the current onboarding steps to the API and automatically invalidates the cache to ensure fresh data.

### `completeStep(stepName: OnboardingStep): Promise<void>`
Marks a specific step as completed and saves to the API. If no steps are loaded, it will load them first.

### `clearError(): void`
Clears any error state.

## Key Properties

### `onboardingSteps: OnboardingWizardEntity | null`
The main onboarding steps entity. Null when not loaded.

### `isLoading: boolean`
Indicates if an API operation is in progress.

### `error: string | null`
Contains error message if an operation failed, null otherwise.

## Computed Getters

### `steps: OnboardingStepStatusEntity[]`
Returns all onboarding step entities in the defined order. Returns empty array if no data loaded.

### `firstIncompleteStep: OnboardingStepStatusEntity | undefined`
Returns the first step that is not completed. Returns undefined if all steps are completed or no data loaded.

### `isCompleted: boolean`
Returns true if all onboarding steps are completed, false otherwise.

## TanStack Query Integration

The store uses TanStack Query's `QueryClient` directly to:

- **Cache data**: Onboarding steps are cached for 5 minutes by default
- **Automatic retries**: Failed requests are automatically retried
- **Background refetching**: Data is refetched in the background when stale
- **Cache invalidation**: After saving steps, the cache is invalidated to ensure fresh data
- **Query deduplication**: Multiple requests for the same data are deduplicated

Query keys are managed through the `onboardingKeys` factory in `useOnboardingQueries.ts`.

## Usage Example

```typescript
import { observer } from 'mobx-react-lite'
import { useStores } from '../hooks/useStores'

const OnboardingComponent = observer(() => {
  const { onboardingStore } = useStores()

  useEffect(() => {
    onboardingStore.loadOnboardingSteps()
  }, [onboardingStore])

  if (onboardingStore.isLoading) {
    return <div>Loading...</div>
  }

  if (onboardingStore.error) {
    return <div>Error: {onboardingStore.error}</div>
  }

  return (
    <div>
      {onboardingStore.steps.map(step => (
        <div key={step.step}>
          {step.step}: {step.isCompleted ? 'Done' : 'Pending'}
        </div>
      ))}
    </div>
  )
})
```

## Store Access

The OnboardingStore is available through the RootStore and can be accessed via:

```typescript
import { useStores } from '../hooks/useStores'

const { onboardingStore } = useStores()
```

## Design Principles

1. **Single Responsibility**: The store only manages onboarding steps data
2. **Entity Abstraction**: Only entity objects are exposed, raw API data is internal
3. **Centralized API Access**: All REST calls go through this store, leveraging TanStack Query
4. **Reactive State**: Uses MobX for automatic UI updates
5. **Query Benefits**: Leverages TanStack Query for caching, retries, and performance optimization
6. **Error Resilience**: Proper error handling and recovery mechanisms

## Dependencies

- `mobx`: For reactive state management
- `@tanstack/react-query`: For query management, caching, and API optimization
- `RestService`: For API communication
- `OnboardingWizardEntity`: For data encapsulation
- `OnboardingStepStatusEntity`: For individual step data
- Onboarding schemas: For type definitions

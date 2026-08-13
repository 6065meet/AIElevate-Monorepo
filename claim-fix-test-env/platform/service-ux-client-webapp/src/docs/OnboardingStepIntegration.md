# Onboarding Step Integration Solution

## Overview

This solution enables the OnboardingRoute to programmatically access save and validation methods from individual step components (MagicLinkRoute, SecuritySettingsRoute, and EhrConnectionRoute) while maintaining their existing functionality when used as standalone pages.

## Problem

The onboarding process needed a way to:
1. Validate step data when the user clicks "Next"
2. Save step data programmatically from the OnboardingRoute
3. Check for unsaved changes
4. Maintain existing functionality when components are used outside of onboarding

## Solution Architecture

### 1. OnboardingStepRef Interface

Created a standardized interface that all step components implement, plus props interface for onboarding-specific behavior:

```typescript
// src/types/OnboardingStepRef.ts
export interface OnboardingStepProps {
  isOnboarding?: boolean
}

export interface OnboardingStepRef {
  validate: () => Promise<boolean>
  save: () => Promise<boolean>
  hasUnsavedChanges: () => boolean
}
```

### 2. Component Updates

Each step component was updated to use `forwardRef` and `useImperativeHandle`:

#### MagicLinkRoute
- ✅ Implements validation for email subject field
- ✅ Implements save using existing `usePutMagicLinkSettingsQuery`
- ✅ Checks unsaved changes from `magicLinkSettingsStore`

#### SecuritySettingsRoute
- ✅ Implements validation for IP and domain entries
- ✅ Implements save using new `usePostSecuritySettingsQuery`
- ✅ Checks unsaved changes using store's `isStatePristine()` method

#### EhrConnectionRoute
- ✅ Always returns true for validation (organization management is optional)
- ✅ Always returns true for save (no global save needed)
- ✅ Always returns false for unsaved changes (no global state)

### 3. OnboardingStore Integration

Updated `validateAndCompleteCurrentStep` method to accept optional step references:

```typescript
async validateAndCompleteCurrentStep(
  step: OnboardingStepStatusEntity,
  stepRef?: { validate: () => Promise<boolean>; save: () => Promise<boolean> }
): Promise<boolean>
```

### 4. OnboardingRoute Updates

- Creates refs for each step component using `useRef<Record<string, OnboardingStepRef | null>>`
- Renders components with refs using direct imports (not RouteComponent)
- Passes current step ref to OnboardingPager

### 5. OnboardingPager Updates

- Accepts optional `stepRef` prop
- Uses step ref for validation and save when available
- Falls back to store's basic validation for backwards compatibility

## Implementation Details

### Component Structure

```typescript
// Example implementation pattern
export default observer(forwardRef<OnboardingStepRef, OnboardingStepProps>(function ComponentName(props, ref) {
  const { isOnboarding = false } = props

  // ... existing component logic

  useImperativeHandle(ref, () => ({
    validate: async (): Promise<boolean> => {
      // Component-specific validation logic
      return isValid
    },
    save: async (): Promise<boolean> => {
      // Component-specific save logic using mutations
      return saveSuccess
    },
    hasUnsavedChanges: (): boolean => {
      // Check component-specific unsaved changes
      return hasChanges
    }
  }), [/* dependencies */])

  // ... rest of component with conditional save button rendering
  return (
    <PageContent>
      <LoginSettingsHeader
        title="Component Title"
        instructions="Component instructions"
        hideSaveButton={isOnboarding}
        handleSave={handleSave}
        // ... other props
      />
      {/* ... rest of component JSX */}
    </PageContent>
  )
}))
```

### Save Button Integration

Each component's existing save button continues to work by calling the same methods exposed through the ref:

```typescript
const handleSave = async () => {
  if (ref && 'current' in ref && ref.current) {
    await ref.current.save()
  }
}
```

### New Query Hook

Created `usePostSecuritySettingsQuery` for SecuritySettingsRoute save functionality:

```typescript
// src/queries/usePostSecuritySettingsQuery.ts
export function usePostSecuritySettingsQuery(): UseMutationResult<
  SecuritySettingsDomain.SecuritySettingsCreateResponse,
  Error,
  SecuritySettingsDomain.SecuritySettingsCreateRequest
>
```

### Store Enhancements

Added methods to SecuritySettingsStore:
- `toConfigObject()` - Converts store state to API format
- `validate()` - Validates current settings
- `refreshStateHash()` - Public method to update state hash after save

## Benefits

1. **Backward Compatibility**: All existing functionality preserved
2. **Separation of Concerns**: Each component manages its own validation and save logic
3. **Reusability**: Components work in both onboarding and standalone contexts
4. **Type Safety**: Full TypeScript support with proper interfaces
5. **Extensibility**: Easy to add new step components following the same pattern
6. **Clean UX**: Save buttons are hidden during onboarding to avoid confusion

## Usage Examples

### Adding a New Step Component

1. Implement the `OnboardingStepRef` interface and accept `OnboardingStepProps`:

```typescript
export default observer(forwardRef<OnboardingStepRef, OnboardingStepProps>(function NewStepRoute(props, ref) {
  const { isOnboarding = false } = props

  useImperativeHandle(ref, () => ({
    validate: async () => {
      // Your validation logic
      return true
    },
    save: async () => {
      // Your save logic
      return true
    },
    hasUnsavedChanges: () => {
      // Check for unsaved changes
      return false
    }
  }), [])

  // Your component JSX with conditional save button
  return (
    <PageContent>
      <LoginSettingsHeader
        title="New Step Title"
        hideSaveButton={isOnboarding}
        handleSave={handleSave}
        // ... other props
      />
      {/* ... rest of component */}
    </PageContent>
  )
}))
```

2. Add to OnboardingStore's `getStepComponent` method
3. Add to OnboardingRoute's `renderStepComponent` switch statement with `isOnboarding={true}`

### Accessing Step Methods in OnboardingRoute

```typescript
// Get current step ref
const currentStepRef = stepRefs.current[currentStep.step]

// Call methods if available
if (currentStepRef) {
  const isValid = await currentStepRef.validate()
  const saveResult = await currentStepRef.save()
  const hasChanges = currentStepRef.hasUnsavedChanges()
}
```

## Testing

The solution includes comprehensive tests in `src/__tests__/OnboardingStepRef.test.tsx` that verify:
- All components support forwardRef
- All methods are properly exposed
- Methods can be called and return expected types

## Files Modified

### New Files
- `src/types/OnboardingStepRef.ts` - Interface definition and props interface
- `src/queries/usePostSecuritySettingsQuery.ts` - Security settings save mutation
- `src/__tests__/OnboardingStepRef.test.tsx` - Integration tests

### Modified Files
- `src/components/routes/ConfigRoute/AuthRoute/MagicLinkRoute/MagicLinkRoute.tsx` - Added forwardRef, isOnboarding prop support, hidden save button
- `src/components/routes/ConfigRoute/AuthRoute/SecuritySettingsRoute/SecuritySettingsRoute.tsx` - Added forwardRef, isOnboarding prop support, hidden save button
- `src/components/routes/EhrConnectionRoute/EhrConnectionRoute.tsx` - Added forwardRef, isOnboarding prop support
- `src/components/routes/OnboardingRoute/OnboardingRoute.tsx` - Updated to pass isOnboarding={true} to components
- `src/components/routes/OnboardingRoute/OnboardingPager.tsx` - Enhanced to use step references
- `src/components/ui/LoginSettingsHeader.tsx` - Added hideSaveButton prop to conditionally hide save button
- `src/stores/OnboardingStore.ts` - Enhanced validateAndCompleteCurrentStep method
- `src/stores/SecuritySettingsStore.ts` - Added validation and config generation methods

## Future Enhancements

1. **Enhanced Validation**: Add more sophisticated validation rules per step
2. **Progress Persistence**: Save progress state for interrupted onboarding flows
3. **Conditional Steps**: Support for dynamic step flows based on user choices
4. **Validation Feedback**: Improve user feedback for validation failures
5. **Auto-save**: Implement auto-save functionality for better UX

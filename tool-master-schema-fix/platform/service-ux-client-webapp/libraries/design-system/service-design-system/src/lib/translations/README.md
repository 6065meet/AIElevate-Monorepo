# Design System Translations

This module provides a centralized context for managing translations across all design system components.

## Features

- Centralized translation management
- Component-specific translation hooks
- Type-safe translation updates
- Easy to extend for new components

## Usage

### Basic Setup

Wrap your application with the `DesignSystemTranslationsProvider`:

```tsx
import { DesignSystemTranslationsProvider } from '@/service-design-system/lib/translations'

function App() {
  return (
    <DesignSystemTranslationsProvider>
      <YourApp />
    </DesignSystemTranslationsProvider>
  )
}
```

### Setting Default Translations

You can provide default translations when setting up the provider:

```tsx
import { DesignSystemTranslationsProvider } from '@/service-design-system/lib/translations'

const defaultTranslations = {
  dialog: {
    confirmLabel: 'Yes',
    cancelLabel: 'No',
    alertOkLabel: 'Got it',
    closeButtonAriaLabel: 'Close dialog'
  },
  // Add translations for other components as needed
}

function App() {
  return (
    <DesignSystemTranslationsProvider defaultTranslations={defaultTranslations}>
      <YourApp />
    </DesignSystemTranslationsProvider>
  )
}
```

### Using Translations

#### For Dialog Components

Use the `useDialogTranslations` hook in your dialog components:

```tsx
import { useDialogTranslations } from '@/service-design-system/lib/translations'

function MyDialog() {
  const { translations } = useDialogTranslations()

  return (
    <Dialog>
      <Button>{translations.confirmLabel || 'Confirm'}</Button>
    </Dialog>
  )
}
```

#### For Other Components

Use the `useComponentTranslations` hook for specific components:

```tsx
import { useComponentTranslations } from '@/service-design-system/lib/translations'

function MyDatePicker() {
  const { translations } = useComponentTranslations('datePicker')

  return (
    <DatePicker
      todayLabel={translations.todayLabel || 'Today'}
      clearLabel={translations.clearLabel || 'Clear'}
    />
  )
}
```

### Updating Translations

#### Update All Translations

```tsx
import { useDesignSystemTranslations } from '@/service-design-system/lib/translations'

function TranslationSettings() {
  const { setTranslations } = useDesignSystemTranslations()

  const updateAllTranslations = () => {
    setTranslations({
      dialog: {
        confirmLabel: 'Confirm',
        cancelLabel: 'Cancel'
      },
      // Other component translations
    })
  }

  return (
    <Button onClick={updateAllTranslations}>
      Update Translations
    </Button>
  )
}
```

#### Update Component-Specific Translations

```tsx
import { useDialogTranslations } from '@/service-design-system/lib/translations'

function DialogSettings() {
  const { setTranslations } = useDialogTranslations()

  const updateDialogTranslations = () => {
    setTranslations({
      confirmLabel: 'Yes',
      cancelLabel: 'No'
    })
  }

  return (
    <Button onClick={updateDialogTranslations}>
      Update Dialog Translations
    </Button>
  )
}
```

## Extending for New Components

1. Update the `DesignSystemTranslations` interface in `DesignSystemTranslationsContext.tsx`:

```tsx
interface DesignSystemTranslations {
  dialog?: DialogTranslations
  datePicker?: DatePickerTranslations  // Add your new component
}

// Define your component's translations
interface DatePickerTranslations {
  todayLabel?: string
  clearLabel?: string
  // Add more translations as needed
}
```

2. Use the translation hooks in your components as described above

## Migration from DialogTranslationsContext

The `useDialogTranslations` hook serves as a drop-in replacement for the previous implementation, so existing components using dialog translations should continue to work without changes.

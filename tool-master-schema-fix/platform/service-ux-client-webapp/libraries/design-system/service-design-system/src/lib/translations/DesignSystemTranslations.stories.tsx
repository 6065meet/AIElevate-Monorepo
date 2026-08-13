import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { Button } from '@/service-design-system/components/current/buttons/Button/Button'
import { AlertDialog } from '@/service-design-system/components/current/dialogs/AlertDialog/AlertDialog'
import { ConfirmDialog } from '@/service-design-system/components/current/dialogs/ConfirmDialog/ConfirmDialog'
import { Dialog } from '@/service-design-system/components/current/dialogs/Dialog/Dialog'
import { TextField } from '@/service-design-system/components/current/form/inputs/TextField/TextField'
import { BasicPicker } from '@/service-design-system/components/current/selectors/BasicPicker/BasicPicker'
import {
  DesignSystemTranslationsProvider,
  useBasicPickerTranslations,
  useDesignSystemTranslations,
  useDialogTranslations,
  useTextFieldTranslations
} from '@/service-design-system/lib/translations'

// Function to generate readable random words
function generateReadableWord(length = 5): string {
  // Vowels and consonants for more readable random words
  const vowels = 'aeiou'
  const consonants = 'bcdfghjklmnpqrstvwxyz'

  let result = ''
  for (let i = 0; i < length; i++) {
    // Alternate between consonants and vowels for readability
    const charSet = i % 2 === 0 ? consonants : vowels
    result += charSet[Math.floor(Math.random() * charSet.length)]
  }

  // Capitalize first letter
  return result.charAt(0).toUpperCase() + result.slice(1)
}
// Component to demonstrate translations in action
function TranslationDemo({ suppressContext }: { suppressContext?: boolean }) {
  const { translations, setTranslations } = useDesignSystemTranslations()
  const {
    translations: dialogTranslations,
    setTranslations: setDialogTranslations
  } = useDialogTranslations()
  const {
    translations: basicPickerTranslations,
    setTranslations: setBasicPickerTranslations
  } = useBasicPickerTranslations()
  const {
    translations: textFieldTranslations,
    setTranslations: setTextFieldTranslations
  } = useTextFieldTranslations()
  const [showAlert, setShowAlert] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  // Sample data for BasicPicker
  const pickerOptions = [
    { id: '1', name: 'Option 1' },
    { id: '2', name: 'Option 2' },
    { id: '3', name: 'Option 3' },
    { id: '4', name: 'Option 4' },
    { id: '5', name: 'Option 5' }
  ]

  const [selectedPickerItems, setSelectedPickerItems] = useState<
    (typeof pickerOptions)[0][]
  >([])

  function setGlobalComponentTranslationsWithRandomValues() {
    // Generate random readable words
    const randomTranslations = {
      alertOkLabel: `alertOk_${generateReadableWord(4)}`,
      confirmLabel: `confirm_${generateReadableWord(5)}`,
      cancelLabel: `cancel_${generateReadableWord(4)}`,
      closeButtonAriaLabel: `closeButton_${generateReadableWord(6)}`
    }
    setTranslations({ dialog: randomTranslations })
  }
  const designSystemInterfaceKeys = Object.keys(translations)
  function resetGlobalTranslations() {
    // Reset all translations to undefined
    const resetTranslations: Record<string, any> = {}
    designSystemInterfaceKeys.forEach(key => {
      resetTranslations[key] = undefined
    })
    setTranslations(resetTranslations, false)
  }

  function resetDialogTranslations() {
    setDialogTranslations({}, false)
  }

  function resetBasicPickerTranslations() {
    setBasicPickerTranslations({}, false)
  }

  function resetTextFieldTranslations() {
    setTextFieldTranslations({}, false)
  }

  const seDialogTranslationsRandomValues = () => {
    const randomTranslations = {
      alertOkLabel: `alertOk_${generateReadableWord(4)}`,
      confirmLabel: `confirm_${generateReadableWord(5)}`,
      cancelLabel: `cancel_${generateReadableWord(4)}`,
      closeButtonAriaLabel: `closeButton_${generateReadableWord(6)}`
    }
    setDialogTranslations(randomTranslations)
    console.log('Dialog translations set to:', randomTranslations)
  }

  const setBasicPickerTranslationsRandomValues = () => {
    const randomTranslations = {
      selectAllLabel: `selectAll_${generateReadableWord(4)}`,
      clearAllLabel: `clearAll_${generateReadableWord(5)}`,
      selectedCountLabel: `selected_${generateReadableWord(4)}`,
      totalCountLabel: `total_${generateReadableWord(4)}`,
      searchPlaceholder: `search_${generateReadableWord(6)}`,
      noResultsLabel: `noResults_${generateReadableWord(7)}`,
      clearButtonAriaLabel: `clearButton_${generateReadableWord(5)}`
    }
    setBasicPickerTranslations(randomTranslations)
    console.log('BasicPicker translations set to:', randomTranslations)
  }

  const setTextFieldTranslationsRandomValues = () => {
    const randomTranslations = {
      clearButtonAriaLabel: `clearBtn_${generateReadableWord(5)}`,
      searchPlaceholder: `searchFor_${generateReadableWord(6)}`,
      emailPlaceholder: `emailAddr_${generateReadableWord(5)}`,
      telPlaceholder: `phone_${generateReadableWord(4)}`,
      urlPlaceholder: `webUrl_${generateReadableWord(4)}`,
      passwordPlaceholder: `pwd_${generateReadableWord(5)}`
    }
    setTextFieldTranslations(randomTranslations)
    console.log('TextField translations set to:', randomTranslations)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <h2 className="text-xl font-bold">Current Dialog Translations</h2>
          <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded max-h-40 overflow-auto">
            {JSON.stringify(dialogTranslations, null, 2) || '{}'}
          </pre>
        </div>

        <div>
          <h2 className="text-xl font-bold">
            Current BasicPicker Translations
          </h2>
          <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded max-h-40 overflow-auto">
            {JSON.stringify(basicPickerTranslations, null, 2) || '{}'}
          </pre>
        </div>
      </div>

      <div className="mt-4">
        <h2 className="text-xl font-bold">Current TextField Translations</h2>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded max-h-40 overflow-auto">
          {JSON.stringify(textFieldTranslations, null, 2) || '{}'}
        </pre>
      </div>

      <h2 className="text-xl font-bold mt-4">All Translations</h2>
      <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded max-h-40 overflow-auto">
        {JSON.stringify(translations, null, 2) || '{}'}
      </pre>

      <div className="space-x-2 flex flex-wrap gap-2">
        <Button
          variant="destructive"
          onClick={() => setGlobalComponentTranslationsWithRandomValues()}
        >
          Random Dialog Translations (Global)
        </Button>
        <Button
          variant="destructive"
          onClick={() => seDialogTranslationsRandomValues()}
        >
          Random Dialog Translations (Hook)
        </Button>
        <Button
          variant="destructive"
          onClick={() => setBasicPickerTranslationsRandomValues()}
        >
          Random BasicPicker Translations
        </Button>
        <Button
          variant="destructive"
          onClick={() => setTextFieldTranslationsRandomValues()}
        >
          Random TextField Translations
        </Button>

        <Button variant="outline" onClick={() => resetGlobalTranslations()}>
          Reset global translations
        </Button>

        <Button variant="outline" onClick={() => resetDialogTranslations()}>
          Reset dialog translations
        </Button>

        <Button
          variant="outline"
          onClick={() => resetBasicPickerTranslations()}
        >
          Reset BasicPicker translations
        </Button>

        <Button variant="outline" onClick={() => resetTextFieldTranslations()}>
          Reset TextField translations
        </Button>
      </div>

      <div className="my-4 p-4 border border-gray-200 dark:border-gray-700 rounded">
        <h3 className="font-bold">Live Translation Demo</h3>
        <p>Click buttons above to see these values update automatically:</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-2">
          <div>
            <h4 className="font-semibold mb-2">Dialog Translations:</h4>
            <ul className="list-disc pl-5">
              <li>
                Confirm Label:{' '}
                <span className="font-mono">
                  {dialogTranslations.confirmLabel}
                </span>
              </li>
              <li>
                Cancel Label:{' '}
                <span className="font-mono">
                  {dialogTranslations.cancelLabel}
                </span>
              </li>
              <li>
                Alert OK Label:{' '}
                <span className="font-mono">
                  {dialogTranslations.alertOkLabel}
                </span>
              </li>
              <li>
                Close Button Aria Label:{' '}
                <span className="font-mono">
                  {dialogTranslations.closeButtonAriaLabel}
                </span>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-2">BasicPicker Translations:</h4>
            <ul className="list-disc pl-5">
              <li>
                Select All Label:{' '}
                <span className="font-mono">
                  {basicPickerTranslations.selectAllLabel}
                </span>
              </li>
              <li>
                Clear All Label:{' '}
                <span className="font-mono">
                  {basicPickerTranslations.clearAllLabel}
                </span>
              </li>
              <li>
                Search Placeholder:{' '}
                <span className="font-mono">
                  {basicPickerTranslations.searchPlaceholder}
                </span>
              </li>
              <li>
                No Results Label:{' '}
                <span className="font-mono">
                  {basicPickerTranslations.noResultsLabel}
                </span>
              </li>
              <li>
                Selected Count Label:{' '}
                <span className="font-mono">
                  {typeof basicPickerTranslations.selectedCountLabel ===
                  'function'
                    ? 'Function: (count) => {...}'
                    : basicPickerTranslations.selectedCountLabel}
                </span>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-2">TextField Translations:</h4>
            <ul className="list-disc pl-5">
              <li>
                Clear Button Aria Label:{' '}
                <span className="font-mono">
                  {textFieldTranslations.clearButtonAriaLabel}
                </span>
              </li>
              <li>
                Search Placeholder:{' '}
                <span className="font-mono">
                  {textFieldTranslations.searchPlaceholder}
                </span>
              </li>
              <li>
                Email Placeholder:{' '}
                <span className="font-mono">
                  {textFieldTranslations.emailPlaceholder}
                </span>
              </li>
              <li>
                Tel Placeholder:{' '}
                <span className="font-mono">
                  {textFieldTranslations.telPlaceholder}
                </span>
              </li>
              <li>
                URL Placeholder:{' '}
                <span className="font-mono">
                  {textFieldTranslations.urlPlaceholder}
                </span>
              </li>
              <li>
                Password Placeholder:{' '}
                <span className="font-mono">
                  {textFieldTranslations.passwordPlaceholder}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t pt-4 mt-4">
        <h2 className="text-xl font-bold mb-4">Component Examples</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <h3 className="font-medium mb-2">Dialog Components:</h3>
            <div className="space-x-2">
              {/* Using the Dialog component directly with proper props */}
              <Dialog
                triggerButtonLabel="Open Dialog"
                title="Example Dialog"
                content="This dialog uses the translations for the X button in the corner."
                footerCloseButtonLabel="Close" // Explicitly providing the label
              />

              <Button onClick={() => setShowAlert(true)}>Open Alert</Button>

              <Button onClick={() => setShowConfirm(true)}>Open Confirm</Button>
            </div>
          </div>

          <div>
            <h3 className="font-medium mb-2">BasicPicker Component:</h3>
            <div>
              <BasicPicker
                options={pickerOptions}
                onChange={items => setSelectedPickerItems(items)}
              />
              <p className="mt-2 text-sm text-gray-500">
                Selected:{' '}
                {selectedPickerItems.map(item => item.name).join(', ') ||
                  'None'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div>
            <h3 className="text-lg font-bold mb-2">TextField Examples</h3>
            <div className="space-y-4 w-full max-w-sm">
              <TextField label="Search Field" type="search" />
              <TextField label="Email Field" type="email" />
              <TextField label="Phone Field" type="tel" />
              <TextField label="URL Field" type="url" />
              <TextField label="Password Field" type="password" />
            </div>
          </div>
          <div>{/* Other components go here */}</div>
        </div>

        {showAlert && (
          <AlertDialog
            defaultOpen={true}
            title="Example Alert"
            onOk={() => {
              setShowAlert(false)
              return true // Return true to close the dialog
            }}
          >
            This alert uses the alertOkLabel translation.
          </AlertDialog>
        )}

        {showConfirm && (
          <ConfirmDialog
            defaultOpen={true}
            title="Example Confirm"
            onConfirm={() => {
              setShowConfirm(false)
              return true // Return true to close the dialog
            }}
            onCancel={() => {
              setShowConfirm(false)
              return true // Return true to close the dialog
            }}
          >
            This confirm dialog uses the confirmLabel and cancelLabel
            translations.
          </ConfirmDialog>
        )}
      </div>
    </div>
  )
}

// Define the interface for the story args
interface TranslationStoryArgs {
  // Dialog translations
  confirmLabel: string
  cancelLabel: string
  alertOkLabel: string
  closeButtonAriaLabel: string

  // BasicPicker translations
  selectAllLabel: string
  clearAllLabel: string
  searchPlaceholder: string
  noResultsLabel: string
  selectedCountLabel: string
  totalCountLabel: string
  clearButtonAriaLabel: string

  // TextField translations
  textFieldClearButtonAriaLabel: string
  textFieldSearchPlaceholder: string
  textFieldEmailPlaceholder: string
  textFieldTelPlaceholder: string
  textFieldUrlPlaceholder: string
  textFieldPasswordPlaceholder: string

  // General story options
  suppressContext: boolean
}

const meta: Meta<TranslationStoryArgs> = {
  title: 'Design System/Translations',
  parameters: {
    layout: 'padded'
  },
  argTypes: {
    // General story options
    suppressContext: {
      control: 'boolean',
      description: 'Set to true not to use the context provider',
      defaultValue: false
    },

    // Dialog translations
    confirmLabel: {
      control: 'text',
      description: 'Label for the confirm button in the confirm dialog',
      defaultValue: 'Confirm'
    },
    cancelLabel: {
      control: 'text',
      description: 'Label for the cancel button in the confirm dialog',
      defaultValue: 'Cancel'
    },
    alertOkLabel: {
      control: 'text',
      description: 'Label for the OK button in the alert dialog',
      defaultValue: 'OK'
    },
    closeButtonAriaLabel: {
      control: 'text',
      description: 'Aria label for the close button in the dialog',
      defaultValue: 'Close dialog window'
    },

    // BasicPicker translations
    selectAllLabel: {
      control: 'text',
      description: 'Label for the select all button in the BasicPicker',
      defaultValue: 'Select all'
    },
    clearAllLabel: {
      control: 'text',
      description: 'Label for the clear all button in the BasicPicker',
      defaultValue: 'Clear all'
    },
    searchPlaceholder: {
      control: 'text',
      description: 'Placeholder text for the search field in the BasicPicker',
      defaultValue: 'Search...'
    },
    noResultsLabel: {
      control: 'text',
      description:
        'Text shown when no search results are found in the BasicPicker',
      defaultValue: 'No results found'
    },
    selectedCountLabel: {
      control: 'text',
      description: 'Label for selected items count in the BasicPicker',
      defaultValue: 'selected'
    },
    totalCountLabel: {
      control: 'text',
      description: 'Label for total items count in the BasicPicker',
      defaultValue: 'total'
    },
    clearButtonAriaLabel: {
      control: 'text',
      description: 'Aria label for the clear button in the BasicPicker',
      defaultValue: 'Clear selection'
    },

    // TextField translations
    textFieldClearButtonAriaLabel: {
      control: 'text',
      description: 'Aria label for the clear button in the TextField',
      defaultValue: 'Clear input'
    },
    textFieldSearchPlaceholder: {
      control: 'text',
      description: 'Placeholder text for the search field in the TextField',
      defaultValue: 'Search...'
    },
    textFieldEmailPlaceholder: {
      control: 'text',
      description: 'Placeholder text for the email field in the TextField',
      defaultValue: 'Email address'
    },
    textFieldTelPlaceholder: {
      control: 'text',
      description: 'Placeholder text for the telephone field in the TextField',
      defaultValue: 'Phone number'
    },
    textFieldUrlPlaceholder: {
      control: 'text',
      description: 'Placeholder text for the URL field in the TextField',
      defaultValue: 'Website URL'
    },
    textFieldPasswordPlaceholder: {
      control: 'text',
      description: 'Placeholder text for the password field in the TextField',
      defaultValue: 'Password'
    }
  },
  render: args =>
    args.suppressContext === true ? (
      <TranslationDemo suppressContext />
    ) : (
      <DesignSystemTranslationsProvider
        defaultTranslations={{
          dialog: {
            confirmLabel: args.confirmLabel,
            cancelLabel: args.cancelLabel,
            alertOkLabel: args.alertOkLabel,
            closeButtonAriaLabel: args.closeButtonAriaLabel
          },
          basicPicker: {
            selectAllLabel: args.selectAllLabel,
            clearAllLabel: args.clearAllLabel,
            searchPlaceholder: args.searchPlaceholder,
            noResultsLabel: args.noResultsLabel,
            selectedCountLabel: args.selectedCountLabel,
            totalCountLabel: args.totalCountLabel,
            clearButtonAriaLabel: args.clearButtonAriaLabel
          },
          textField: {
            clearButtonAriaLabel: args.textFieldClearButtonAriaLabel,
            searchPlaceholder: args.textFieldSearchPlaceholder,
            emailPlaceholder: args.textFieldEmailPlaceholder,
            telPlaceholder: args.textFieldTelPlaceholder,
            urlPlaceholder: args.textFieldUrlPlaceholder,
            passwordPlaceholder: args.textFieldPasswordPlaceholder
          }
        }}
      >
        <h2>With Context</h2>
        <TranslationDemo />
      </DesignSystemTranslationsProvider>
    )
}

export default meta

// Story with default translations
export const Default: StoryObj<TranslationStoryArgs> = {
  args: {}
}
export const Customized: StoryObj<TranslationStoryArgs> = {
  args: {
    confirmLabel: 'Accept',
    cancelLabel: 'Decline',
    alertOkLabel: 'Okay',
    closeButtonAriaLabel: 'Close dialog window'
  }
}

export const NoContext: StoryObj<TranslationStoryArgs> = {
  args: {
    suppressContext: true
  }
}
export const DialogTranslations: StoryObj<TranslationStoryArgs> = {
  args: {
    confirmLabel: 'Accept',
    cancelLabel: 'Decline',
    alertOkLabel: 'Okay',
    closeButtonAriaLabel: 'Close dialog window'
  }
}

export const BasicPickerTranslations: StoryObj<TranslationStoryArgs> = {
  args: {
    selectAllLabel: 'Select everything',
    clearAllLabel: 'Clear everything',
    selectedCountLabel: 'items selected',
    totalCountLabel: 'total items',
    searchPlaceholder: 'Find options...',
    noResultsLabel: 'No matching options found',
    clearButtonAriaLabel: 'Reset selection'
  }
}

export const TextFieldTranslations: StoryObj<TranslationStoryArgs> = {
  args: {
    textFieldClearButtonAriaLabel: 'Delete text',
    textFieldSearchPlaceholder: 'Type to find...',
    textFieldEmailPlaceholder: 'Enter your email',
    textFieldTelPlaceholder: 'Enter your phone',
    textFieldUrlPlaceholder: 'Enter website address',
    textFieldPasswordPlaceholder: 'Enter your secret password'
  }
}

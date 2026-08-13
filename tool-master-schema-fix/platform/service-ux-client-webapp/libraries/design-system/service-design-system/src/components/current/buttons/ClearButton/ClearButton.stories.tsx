import type { Meta, StoryObj } from '@storybook/react'
import { Trash2, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { ClearButton } from './ClearButton'

const meta: Meta<typeof ClearButton> = {
  title: 'Components/Buttons/ClearButton',
  component: ClearButton,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A reusable clear button component that can be used in form fields with optional visibility controls.'
      }
    }
  },
  argTypes: {
    size: {
      control: { type: 'radio' },
      options: ['sm', 'md', 'lg', 'icon'],
      description: 'Size of the clear button'
    },
    showOnGroupHover: {
      control: { type: 'boolean' },
      description: 'Whether to show the button on group hover'
    },
    showOnGroupFocus: {
      control: { type: 'boolean' },
      description: 'Whether to show the button on group focus'
    },
    isDisabled: {
      control: { type: 'boolean' },
      description: 'Whether the button should be disabled'
    }
  }
}

export default meta
type Story = StoryObj<typeof ClearButton>

// Wrapper component to demonstrate the button in context
const ClearButtonDemo = ({
  showOnGroupHover = false,
  showOnGroupFocus = false,
  size = 'md',
  isDisabled = false,
  icon,
  ...props
}: {
  showOnGroupHover?: boolean
  showOnGroupFocus?: boolean
  size?: 'sm' | 'md' | 'lg' | 'icon'
  isDisabled?: boolean
  icon?: React.ReactNode
}) => {
  const [textValue, setTextValue] = useState('Sample text value...')
  const inputRef = useRef<HTMLInputElement>(null)

  const handleClear = () => {
    setTextValue('')
    // Focus the input after clearing to make the interaction feel more natural
    setTimeout(() => {
      inputRef.current?.focus()
    }, 0)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setTextValue(e.target.value)
  }

  const getContainerStyles = () => {
    const hasValue = textValue.length > 0
    return cn(
      'relative group border rounded-md bg-white shadow-sm flex items-center',
      'border-gray-300 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500',
      {
        'h-8': size === 'sm' || size === 'icon',
        'h-9': size === 'md',
        'h-10': size === 'lg',
        // Add right padding when clear button is visible
        'pr-8': hasValue && !isDisabled && (size === 'sm' || size === 'icon'),
        'pr-9': hasValue && !isDisabled && size === 'md',
        'pr-10': hasValue && !isDisabled && size === 'lg',
        // Normal padding when no clear button
        'pr-2': (!hasValue || isDisabled) && (size === 'sm' || size === 'icon'),
        'pr-3': (!hasValue || isDisabled) && size === 'md',
        'pr-4': (!hasValue || isDisabled) && size === 'lg',
        // Left padding
        'pl-2': size === 'sm' || size === 'icon',
        'pl-3': size === 'md',
        'pl-4': size === 'lg'
      }
    )
  }

  return (
    <div className="w-64">
      <div className={getContainerStyles()}>
        <input
          ref={inputRef}
          type="text"
          value={textValue}
          onChange={handleInputChange}
          placeholder="Enter text..."
          disabled={isDisabled}
          className="flex-1 bg-transparent border-0 outline-0 focus:ring-0 text-sm min-w-0"
        />
        {textValue && !isDisabled && (
          <ClearButton
            onClear={handleClear}
            size={size}
            showOnGroupHover={showOnGroupHover}
            showOnGroupFocus={showOnGroupFocus}
            icon={icon}
            {...props}
          />
        )}
      </div>
      {!isDisabled ? (
        <div className="mt-2 text-xs text-gray-500">
          Type in the field to see the clear button appear
        </div>
      ) : (
        <div className="mt-2 text-xs text-gray-500">
          Clear button is hidden when the isDisabled is set to true on the
          button
        </div>
      )}
    </div>
  )
}

// Primary story
export const Default: Story = {
  render: args => <ClearButtonDemo {...args} />
}

// Interactive story that shows controls
export const Interactive: Story = {
  args: {
    showOnGroupHover: false,
    showOnGroupFocus: false
  },
  render: args => <ClearButtonDemo {...args} />
}

// Story showing different sizes
export const Sizes: Story = {
  render: args => {
    const { size, ...filteredArgs } = args
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h3 className="text-sm font-medium mb-2">Small (sm)</h3>
          <ClearButtonDemo size="sm" {...filteredArgs} />
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Medium (md)</h3>
          <ClearButtonDemo size="md" {...filteredArgs} />
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Large (lg)</h3>
          <ClearButtonDemo size="lg" {...filteredArgs} />
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Icon (icon)</h3>
          <ClearButtonDemo size="icon" {...filteredArgs} />
        </div>
      </div>
    )
  }
}

// Story showing custom icons
export const CustomIcons: Story = {
  render: args => {
    const { icon, ...filteredArgs } = args
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h3 className="text-sm font-medium mb-2">Default Icon (X)</h3>
          <ClearButtonDemo {...filteredArgs} />
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Trash Icon</h3>
          <ClearButtonDemo icon={<Trash2 />} {...filteredArgs} />
        </div>
      </div>
    )
  }
}

// Story showing visibility behavior
export const VisibilityBehavior: Story = {
  render: args => {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h3 className="text-sm font-medium mb-2">Always Visible</h3>
          <ClearButtonDemo
            showOnGroupHover={false}
            showOnGroupFocus={false}
            {...args}
          />
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Show on Group Hover</h3>
          <ClearButtonDemo
            showOnGroupHover={true}
            showOnGroupFocus={false}
            {...args}
          />
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">Show on Group Focus</h3>
          <ClearButtonDemo
            showOnGroupHover={false}
            showOnGroupFocus={true}
            {...args}
          />
        </div>
        <div>
          <h3 className="text-sm font-medium mb-2">
            Show on Group Hover & Focus
          </h3>
          <ClearButtonDemo
            showOnGroupHover={true}
            showOnGroupFocus={true}
            {...args}
          />
        </div>
      </div>
    )
  }
}

// Story demonstrating focus behavior with clear button
export const FocusDemo: Story = {
  args: {
    showOnGroupFocus: true,
    showOnGroupHover: true,
    tabIndex: 0
  },
  render: args => {
    return (
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-sm font-medium mb-2">
            Focus or hover the input to see the clear button. If focused, you
            can hit Tab because the tabIndex has been set to 0
          </h3>
          <ClearButtonDemo {...args} />
        </div>
        <div className="text-xs text-gray-600 bg-gray-50 p-3 rounded border">
          <strong>Try this:</strong> Click on the input field to focus it. The
          clear button will appear when focused and disappear when you click
          outside.
        </div>
      </div>
    )
  }
}

// Disabled state story
export const Disabled: Story = {
  render: args => {
    return <ClearButtonDemo {...args} isDisabled={true} />
  }
}

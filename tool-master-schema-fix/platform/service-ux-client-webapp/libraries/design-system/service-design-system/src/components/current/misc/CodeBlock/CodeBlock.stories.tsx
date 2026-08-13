import type { Meta, StoryObj } from '@storybook/react'
import { CodeBlock } from './CodeBlock'

const meta = {
  title: 'Components/Misc/CodeBlock',
  component: CodeBlock,
  parameters: {
    layout: 'padded'
  },
  tags: ['autodocs'],
  argTypes: {
    collapsible: {
      control: 'boolean',
      description: 'Whether the code block can be collapsed'
    },
    defaultOpen: {
      control: 'boolean',
      description: 'Whether the code block is open by default'
    },
    showCopyButton: {
      control: 'boolean',
      description: 'Whether to show the copy button'
    },
    title: {
      control: 'text',
      description: 'Title text for the header'
    }
  }
} satisfies Meta<typeof CodeBlock>

export default meta
type Story = StoryObj<typeof meta>

export const Basic: Story = {
  args: {
    title: 'Example Code',
    children: (
      <code>
        {`const greeting = 'Hello, World!'
console.log(greeting)`}
      </code>
    )
  }
}

export const Collapsible: Story = {
  args: {
    title: 'Collapsible Code Block',
    collapsible: true,
    defaultOpen: false,
    children: (
      <code>
        {`function fibonacci(n) {
  if (n <= 1) return n
  return fibonacci(n - 1) + fibonacci(n - 2)
}

console.log(fibonacci(10))`}
      </code>
    )
  }
}

export const LongLineWrapping: Story = {
  args: {
    title: 'Long Lines with Nice Wrapping',
    defaultOpen: true,
    children: (
      <code>
        {`// This demonstrates how long lines wrap nicely within the code block
const veryLongVariableName = "This is a very long string that demonstrates how the CodeBlock component handles text wrapping when the content exceeds the available width of the container"

// Another example with a long URL
const apiEndpoint = "https://api.example.com/v1/users/profile/details?includeMetadata=true&format=json&fields=id,name,email,avatar,preferences,settings&sort=createdAt&order=desc"

// And a long function call chain
const result = someObject.property.nestedProperty.deeplyNestedProperty.evenDeeperProperty.method().anotherMethod().yetAnotherMethod().finalMethod()

// Long comment: Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.`}
      </code>
    )
  }
}

export const JSONExample: Story = {
  args: {
    title: 'JSON Configuration',
    defaultOpen: true,
    children: (
      <code>
        {`{
  "name": "design-system",
  "version": "1.0.0",
  "description": "A comprehensive design system",
  "main": "index.js",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview",
    "storybook": "storybook dev -p 6006",
    "build-storybook": "storybook build"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0"
  }
}`}
      </code>
    )
  }
}

export const WithoutCopyButton: Story = {
  args: {
    title: 'No Copy Button',
    showCopyButton: false,
    defaultOpen: true,
    children: (
      <code>
        {`// Copy button is hidden
const example = 'You cannot copy this easily'`}
      </code>
    )
  }
}

export const CustomHeader: Story = {
  args: {
    header: (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span>🚀</span>
        <span>Custom Header with Icon</span>
      </div>
    ),
    defaultOpen: true,
    children: (
      <code>
        {`// This code block has a custom header
const customHeader = true
console.log('Custom header example')`}
      </code>
    )
  }
}

export const MultilineCode: Story = {
  args: {
    title: 'React Component Example',
    defaultOpen: true,
    children: (
      <code>
        {`import React, { useState } from 'react'

interface ButtonProps {
  onClick: () => void
  children: React.ReactNode
  variant?: 'primary' | 'secondary'
}

export const Button: React.FC<ButtonProps> = ({ 
  onClick, 
  children, 
  variant = 'primary' 
}) => {
  const [isPressed, setIsPressed] = useState(false)

  return (
    <button
      onClick={onClick}
      onMouseDown={() => setIsPressed(true)}
      onMouseUp={() => setIsPressed(false)}
      className={\`btn btn-\${variant} \${isPressed ? 'pressed' : ''}\`}
    >
      {children}
    </button>
  )
}`}
      </code>
    )
  }
}

export const ShellCommands: Story = {
  args: {
    title: 'Terminal Commands',
    defaultOpen: true,
    children: (
      <code>
        {`# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Deploy to production with environment variables
ENVIRONMENT=production API_KEY=your-key-here npm run deploy`}
      </code>
    )
  }
}

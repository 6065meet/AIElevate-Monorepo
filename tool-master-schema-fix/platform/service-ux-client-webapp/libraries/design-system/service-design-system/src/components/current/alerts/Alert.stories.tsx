import type { Meta, StoryObj } from '@storybook/react'
import { CheckCircle, Info, Mail, PlugIcon, TriangleAlert } from 'lucide-react'
import { expect, fn, userEvent, within } from 'storybook/test'
import { Button } from '@/service-design-system/components/current/buttons/Button/Button'
import { ExternalLink } from '@/service-design-system/components/current/links/ExternalLink/ExternalLink'
import IconaCircleAlert from '@/service-design-system/icons/react/IconaCircleAlert'
import IconaHealthAlert from '@/service-design-system/icons/react/IconaHealthAlert'
import { DesignSystemTranslationsProvider } from '@/service-design-system/lib/translations'
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertHeader,
  AlertIcon
} from './Alert'

export default {
  title: 'Components/Alert',
  component: Alert,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: `
The Alert component displays important messages to users in a prominent way. It supports multiple variants and offers both composable and convenient prop-based APIs for different use cases.

## Features

- **Seven variants**: \`warn\`, \`error\`, \`success\`, \`info\`, \`default\`, \`primary\`, and \`borderless\`
- **Token-based styling**: Uses CSS custom properties for consistent theming
- **Flexible API**: Both composable design and convenient props for common usage
- **Accessible**: Uses proper ARIA roles and semantic HTML
- **Dark mode support**: Automatically adapts to dark/light themes

## Usage

The Alert component supports two usage patterns:

### 1. Convenient Props (Recommended for most cases)
For common scenarios, use the \`icon\` and \`header\` props:

\`\`\`tsx
<Alert
  variant="warn"
  icon={<TriangleAlert className="h-5 w-5" />}
  header="Warning"
>
  Your message content here.
</Alert>
\`\`\`

### 2. Composable Design (For complex layouts)
Use separate sub-components for maximum flexibility:

- \`Alert\` - The main container
- \`AlertIcon\` - Optional icon or tag slot
- \`AlertHeader\` - Header/title text
- \`AlertDescription\` - Body content
- \`AlertContent\` - Wrapper for header and description

## Variants

- **Warning**: Used for cautionary messages that need user attention
- **Error**: Used for error messages and critical issues
- **Success**: Used for positive feedback and successful actions
- **Info**: Used for informational messages that should still read as a distinct status
- **Default**: Used for general informational messages
- **Primary**: Used for important notifications using the primary brand color
- **Borderless**: Used for alerts that need to blend with the background

## Design Tokens

Every color comes from a mode-aware \`--tokens-*\` variable, so one class list
covers light and dark. Per the Figma alert boards (light 5970:60514, dark
5970:60519) the fill is not uniform across variants:

- \`warn\` / \`error\` / \`success\`: \`{family}/bg-50\` fill
- \`info\` / \`default\` / \`primary\`: the fuller \`{family}/bg\` fill
- all filled variants: \`{family}/border\` border and \`base/text\` copy

In dark mode several families resolve \`border\` to the same value as their fill
(warn, neutral, info, brand), so those alerts read as borderless blocks — the
dark board renders them the same way.

### Links on an alert
An alert is a *surface*: it owns the background behind its content, so it
publishes \`--link-on-surface\` (the family's \`{family}/text\` token) and any
link-styled child adopts it instead of the global link color, plus an
underline. See the **With Links** story.

### Borderless
Borderless mode has a transparent background and border, uses the inherited
text color, and — having no fill of its own — leaves its links at the standard
link color.

## Accessibility

- Uses \`role="alert"\` for screen reader compatibility
- Proper semantic HTML structure
- Color contrast meets WCAG guidelines
- Keyboard navigation support
        `
      }
    }
  },
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: [
        'warn',
        'error',
        'success',
        'info',
        'default',
        'primary',
        'borderless'
      ],
      description: 'The visual style variant of the alert',
      table: {
        type: {
          summary:
            "'warn' | 'error' | 'success' | 'info' | 'default' | 'primary' | 'borderless'"
        },
        defaultValue: { summary: "'default'" }
      }
    },
    className: {
      control: { type: 'text' },
      description: 'Additional CSS classes to apply to the alert',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: 'undefined' }
      }
    },
    icon: {
      control: false,
      description:
        'Convenient prop for adding an icon without using composition. Accepts any React node.',
      table: {
        type: { summary: 'React.ReactNode' },
        defaultValue: { summary: 'undefined' }
      }
    },
    header: {
      control: false,
      description:
        'Convenient prop for adding a header without using composition. Accepts any React node.',
      table: {
        type: { summary: 'React.ReactNode' },
        defaultValue: { summary: 'undefined' }
      }
    }
  },
  args: {
    variant: 'default'
  }
} satisfies Meta<typeof Alert>

type Story = StoryObj<typeof Alert>

// Simplified usage - content automatically wraps in AlertDescription
export const Simplest: Story = {
  parameters: {
    docs: {
      description: {
        story: `
For the simplest use cases, you can pass content directly to the Alert component without needing to wrap it in AlertContent and AlertDescription. The component will automatically detect this and wrap the content appropriately.

This is perfect for simple text-only alerts:

\`\`\`tsx
<Alert variant="warn">
  You have not configured either an <strong>IP Allow List</strong> or a <strong>Trusted Domain List</strong>.
  This means that any person that receives a Magic Link will be able to sign into the application.
  <strong>We strongly recommend enabling at least one Security method.</strong>
</Alert>
\`\`\`
        `
      }
    }
  },
  render: () => (
    <Alert variant="warn">
      You have not configured either an <strong>IP Allow List</strong> or a{' '}
      <strong>Trusted Domain List</strong>. This means that any person that
      receives a Magic Link will be able to sign into the application.{' '}
      <strong>
        We strongly recommend enabling at least one Security method.
      </strong>
    </Alert>
  )
}

// Basic usage example story
export const BasicExample: Story = {
  parameters: {
    docs: {
      description: {
        story: `
This is the most common usage pattern for the Alert component. It demonstrates the composable structure with all the main sub-components:

\`\`\`tsx
import {
  Alert,
  AlertIcon,
  AlertHeader,
  AlertDescription,
  AlertContent
} from '@/service-design-system/components/current/alerts'
import { TriangleAlert } from 'lucide-react'

function MyAlert() {
  return (
    <Alert variant="warn">
      <AlertIcon>
        <TriangleAlert className="h-5 w-5" />
      </AlertIcon>
      <AlertContent>
        <AlertHeader>Warning</AlertHeader>
        <AlertDescription>
          Please review this information carefully.
        </AlertDescription>
      </AlertContent>
    </Alert>
  )
}
\`\`\`
        `
      }
    }
  },
  render: () => (
    <Alert variant="warn">
      <AlertIcon>
        <TriangleAlert className="h-5 w-5" />
      </AlertIcon>
      <AlertContent>
        <AlertHeader>Warning</AlertHeader>
        <AlertDescription>
          Please review this information carefully.
        </AlertDescription>
      </AlertContent>
    </Alert>
  )
}

// Base alert template
const AlertTemplate = ({
  variant,
  icon,
  title,
  description
}: {
  variant:
    | 'warn'
    | 'error'
    | 'success'
    | 'info'
    | 'default'
    | 'primary'
    | 'borderless'
  icon?: React.ReactNode
  title: string
  description: string
}) => (
  <Alert variant={variant}>
    {icon && <AlertIcon>{icon}</AlertIcon>}
    <AlertContent>
      <AlertHeader>{title}</AlertHeader>
      <AlertDescription>{description}</AlertDescription>
    </AlertContent>
  </Alert>
)

// Individual variant stories
export const Warn: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Used for cautionary messages that need user attention. Typically uses warning icons like triangles or exclamation marks.'
      }
    }
  },
  render: () => (
    <AlertTemplate
      variant="warn"
      icon={<TriangleAlert className="h-5 w-5" />}
      title="Warning"
      description="This is a warning alert. Please review the information before proceeding."
    />
  )
}

export const ErrorAlert: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Used for error messages and critical issues that require immediate attention. Uses red styling to indicate urgency.'
      }
    }
  },
  render: () => (
    <AlertTemplate
      variant="error"
      icon={<IconaCircleAlert className="h-5 w-5" />}
      title="Error"
      description="Something went wrong. Please check your input and try again."
    />
  )
}

export const Success: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Used for positive feedback and successful actions. Uses green styling with check marks or success icons.'
      }
    }
  },
  render: () => (
    <AlertTemplate
      variant="success"
      icon={<CheckCircle className="h-5 w-5" />}
      title="Success"
      description="Your action was completed successfully!"
    />
  )
}

// Named InfoAlert (not Info) so the export does not shadow the lucide `Info`
// icon imported above — same reason as ErrorAlert.
export const InfoAlert: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Used for informational messages that should still read as a distinct status. Uses the info (blue) family.'
      }
    }
  },
  render: () => (
    <AlertTemplate
      variant="info"
      icon={<Info className="h-5 w-5" />}
      title="Heads up"
      description="This run used the most recent data available."
    />
  )
}

export const Default: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Used for general informational messages. This is the default variant with neutral styling.'
      }
    }
  },
  render: () => (
    <AlertTemplate
      variant="default"
      icon={<Info className="h-5 w-5" />}
      title="Information"
      description="Here's some helpful information you should know about."
    />
  )
}

export const Primary: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Used for important notifications using the primary brand color. Best for highlighting key information or calls to action.'
      }
    }
  },
  render: () => (
    <AlertTemplate
      variant="primary"
      icon={<Mail className="h-5 w-5" />}
      title="New Message"
      description="You have received a new message in your inbox."
    />
  )
}

export const Borderless: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Used for alerts that need to blend with the background. Has no background color or border, making it suitable for inline content.'
      }
    }
  },
  render: () => (
    <AlertTemplate
      variant="borderless"
      icon={<IconaHealthAlert className="h-5 w-5" />}
      title="Health Alert"
      description="This is a borderless alert with no background color."
    />
  )
}

// Showcase all variants
export const AllVariants: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'A showcase of all available alert variants side by side for comparison.'
      }
    }
  },
  render: () => (
    <div className="space-y-4">
      <AlertTemplate
        variant="warn"
        icon={<TriangleAlert className="h-5 w-5" />}
        title="Warning"
        description="This is a warning alert. Please review the information before proceeding."
      />

      <AlertTemplate
        variant="error"
        icon={<IconaCircleAlert className="h-5 w-5" />}
        title="Error"
        description="Something went wrong. Please check your input and try again."
      />

      <AlertTemplate
        variant="success"
        icon={<CheckCircle className="h-5 w-5" />}
        title="Success"
        description="Your action was completed successfully!"
      />

      <AlertTemplate
        variant="info"
        icon={<Info className="h-5 w-5" />}
        title="Heads up"
        description="This run used the most recent data available."
      />

      <AlertTemplate
        variant="default"
        icon={<Info className="h-5 w-5" />}
        title="Information"
        description="Here's some helpful information you should know about."
      />

      <AlertTemplate
        variant="primary"
        icon={<Mail className="h-5 w-5" />}
        title="New Message"
        description="You have received a new message in your inbox."
      />

      <AlertTemplate
        variant="borderless"
        icon={<IconaHealthAlert className="h-5 w-5" />}
        title="Health Alert"
        description="This is a borderless alert with no background color."
      />
    </div>
  )
}

// Links on a filled alert
export const WithLinks: Story = {
  parameters: {
    docs: {
      description: {
        story: `Alerts are *surfaces*: they own the background behind their content, so
link-styled children inside them drop the global link color — which is tuned for the
app's base/card surfaces and fails contrast on a status fill — in favour of the family's
\`{family}/text\` token, plus an underline so the affordance never rides on color alone.

This works for \`Link\`, \`ExternalLink\`, and \`Button\` with \`variant="link"\` /
\`"inline-link"\`, in both light and dark mode, with no per-call-site classes. Note the
\`borderless\` variant paints no fill of its own, so its links keep the standard link
color.`
      }
    }
  },
  render: () => (
    <div className="space-y-4">
      {(
        [
          'error',
          'warn',
          'success',
          'info',
          'default',
          'primary',
          'borderless'
        ] as const
      ).map(variant => (
        <Alert key={variant} variant={variant}>
          <AlertIcon>
            <TriangleAlert className="h-5 w-5" />
          </AlertIcon>
          <AlertContent>
            <AlertHeader>Connection Error</AlertHeader>
            <AlertDescription>
              <p>
                We're unable to establish a connection. Please verify your
                inputs and try again, or contact support if the issue persists.
              </p>
              <div className="flex items-center justify-between gap-4">
                <Button variant="link" className="p-0">
                  View Error Details
                </Button>
                <ExternalLink href="https://example.com/support">
                  Contact Support
                </ExternalLink>
              </div>
            </AlertDescription>
          </AlertContent>
        </Alert>
      ))}
    </div>
  )
}

// Without icon
export const WithoutIcon: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Alerts can be used without icons when you want a simpler appearance or when the variant color is sufficient to convey the message type.'
      }
    }
  },
  render: () => (
    <div className="space-y-4">
      <Alert variant="error">
        <AlertContent>
          <AlertHeader>Error</AlertHeader>
          <AlertDescription>
            This error alert doesn't have an icon.
          </AlertDescription>
        </AlertContent>
      </Alert>

      <Alert variant="success">
        <AlertContent>
          <AlertHeader>Success</AlertHeader>
          <AlertDescription>
            This success alert also doesn't have an icon.
          </AlertDescription>
        </AlertContent>
      </Alert>
    </div>
  )
}

export const IsDismissable: Story = {
  args: {
    isDismissable: true,
    onDismiss: fn()
  },
  render: args => (
    <Alert
      {...args}
      variant="default"
      icon={<Info className="h-5 w-5" />}
      header="Dismissable alert"
    >
      This alert includes a dismiss button.
    </Alert>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const dismissButton = canvas.getByRole('button', {
      name: 'Dismiss alert'
    })

    await expect(dismissButton).toBeInTheDocument()

    await userEvent.click(dismissButton)
    await expect(args.onDismiss).toHaveBeenCalledTimes(1)
  }
}

export const DismissAriaLabelFromContextTranslations: Story = {
  render: () => (
    <DesignSystemTranslationsProvider
      syncWithGlobalTranslations={false}
      defaultTranslations={{
        alert: {
          dismissAriaLabel: 'Dismiss translated alert'
        }
      }}
    >
      <Alert
        isDismissable
        variant="default"
        icon={<Info className="h-5 w-5" />}
        header="Context translation"
      >
        Dismiss aria-label comes from translation context.
      </Alert>
    </DesignSystemTranslationsProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('button', {
        name: 'Dismiss translated alert'
      })
    ).toBeInTheDocument()
  }
}

export const DismissAriaLabelPropOverridesContext: Story = {
  render: () => (
    <DesignSystemTranslationsProvider
      syncWithGlobalTranslations={false}
      defaultTranslations={{
        alert: {
          dismissAriaLabel: 'Dismiss translated alert'
        }
      }}
    >
      <Alert
        isDismissable
        dismissAriaLabel="Dismiss prop override"
        variant="default"
        icon={<Info className="h-5 w-5" />}
        header="Prop override"
      >
        Dismiss aria-label should prefer prop value over context translation.
      </Alert>
    </DesignSystemTranslationsProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByRole('button', {
        name: 'Dismiss prop override'
      })
    ).toBeInTheDocument()

    expect(
      canvas.queryByRole('button', {
        name: 'Dismiss translated alert'
      })
    ).not.toBeInTheDocument()
  }
}

// With custom content
export const CustomContent: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The AlertDescription component can contain any React content, including custom icons, multiple paragraphs, lists, and other rich content.'
      }
    }
  },
  render: () => (
    <Alert variant="primary">
      <AlertIcon>
        <div className="h-5 w-5 bg-primary rounded-full flex items-center justify-center text-white text-xs font-bold">
          !
        </div>
      </AlertIcon>
      <AlertContent>
        <AlertHeader>Custom Alert</AlertHeader>
        <AlertDescription>
          <p>This alert contains custom content including:</p>
          <ul className="list-disc list-inside mt-2 space-y-1">
            <li>A custom icon slot</li>
            <li>Multiple paragraphs</li>
            <li>A bulleted list</li>
          </ul>
          <p className="mt-2">
            You can put any React content in the AlertDescription component.
          </p>
        </AlertDescription>
      </AlertContent>
    </Alert>
  )
}

// Only description
export const OnlyDescription: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'For simple alerts, you can omit the AlertHeader and use only the AlertDescription for more concise messaging.'
      }
    }
  },
  render: () => (
    <Alert variant="warn">
      <AlertIcon>
        <TriangleAlert className="h-5 w-5" />
      </AlertIcon>
      <AlertContent>
        <AlertDescription>
          This alert only has a description without a header.
        </AlertDescription>
      </AlertContent>
    </Alert>
  )
}

// Convenient props - Icon and Header
export const ConvenientPropsComplete: Story = {
  parameters: {
    docs: {
      description: {
        story: `
For common use cases, you can use the convenient \`icon\` and \`header\` props instead of composition. This reduces the amount of markup needed:

\`\`\`tsx
<Alert
  variant="warn"
  icon={<TriangleAlert className="h-5 w-5" />}
  header="Warning"
>
  Please review this information carefully.
</Alert>
\`\`\`

This is equivalent to the composition approach but much more concise.
        `
      }
    }
  },
  render: () => (
    <Alert
      variant="warn"
      icon={<TriangleAlert className="h-5 w-5" />}
      header="Warning"
    >
      Please review this information carefully.
    </Alert>
  )
}

// Convenient props - Icon only
export const ConvenientPropsIconOnly: Story = {
  parameters: {
    docs: {
      description: {
        story: `
You can use just the \`icon\` prop without a header for simpler alerts:

\`\`\`tsx
<Alert
  variant="success"
  icon={<CheckCircle className="h-5 w-5" />}
>
  Your changes have been saved successfully.
</Alert>
\`\`\`
        `
      }
    }
  },
  render: () => (
    <Alert variant="success" icon={<CheckCircle className="h-5 w-5" />}>
      Your changes have been saved successfully.
    </Alert>
  )
}

// Convenient props - Header only
export const ConvenientPropsHeaderOnly: Story = {
  parameters: {
    docs: {
      description: {
        story: `
You can use just the \`header\` prop without an icon:

\`\`\`tsx
<Alert
  variant="default"
  header="Important Information"
>
  This is some important information you should know about.
</Alert>
\`\`\`
        `
      }
    }
  },
  render: () => (
    <Alert variant="default" header="Important Information">
      This is some important information you should know about.
    </Alert>
  )
}

// Convenient props with complex content
export const ConvenientPropsComplexContent: Story = {
  parameters: {
    docs: {
      description: {
        story: `
The convenient props work with complex JSX content too. You can pass any React node to the \`icon\` and \`header\` props:

\`\`\`tsx
<Alert
  variant="primary"
  icon={<Mail className="h-5 w-5" />}
  header={<span>New Email <strong>(3)</strong></span>}
>
  You have <strong>3 new messages</strong> in your inbox.
  <a href="#" className="underline">View messages</a>
</Alert>
\`\`\`
        `
      }
    }
  },
  render: () => (
    <Alert
      variant="primary"
      icon={<Mail className="h-5 w-5" />}
      header={
        <span>
          New Email <strong>(3)</strong>
        </span>
      }
    >
      You have <strong>3 new messages</strong> in your inbox.
      <a href="#" className="underline ml-1">
        View messages
      </a>
    </Alert>
  )
}

// All variants with action buttons — use the theme toggle to check both modes
export const WithActionButton: Story = {
  parameters: {
    docs: {
      description: {
        story: `
Alerts follow the active theme like any other surface; they no longer pin nested content to
light-mode tokens. Buttons keep their own variant styling, while link-styled children pick up the
alert's \`--link-on-surface\` color (see the **With Links** story). The \`borderless\` variant paints
no fill, so everything inside it inherits from its context.

Use the **theme toggle** in the toolbar to switch to dark mode and verify the behavior.
      `
      }
    }
  },
  render: () => (
    <div className="space-y-4">
      <Alert variant="success">
        <AlertIcon>
          <PlugIcon className="h-5 w-5" />
        </AlertIcon>
        <AlertContent>
          <AlertHeader>Connection established</AlertHeader>
          <AlertDescription>
            Successfully connected to the database.
          </AlertDescription>
        </AlertContent>
        <Button variant="outline" size="sm" onPress={() => {}}>
          Edit
        </Button>
      </Alert>

      <Alert variant="error">
        <AlertIcon>
          <IconaCircleAlert className="h-5 w-5" />
        </AlertIcon>
        <AlertContent>
          <AlertHeader>Connection failed</AlertHeader>
          <AlertDescription>
            Unable to reach the database. Please check your credentials.
          </AlertDescription>
        </AlertContent>
        <Button variant="outline" size="sm" onPress={() => {}}>
          Retry
        </Button>
      </Alert>

      <Alert variant="warn">
        <AlertIcon>
          <TriangleAlert className="h-5 w-5" />
        </AlertIcon>
        <AlertContent>
          <AlertHeader>Warning</AlertHeader>
          <AlertDescription>Your session will expire soon.</AlertDescription>
        </AlertContent>
        <Button variant="outline" size="sm" onPress={() => {}}>
          Renew
        </Button>
      </Alert>

      <Alert variant="borderless">
        <AlertIcon>
          <Info className="h-5 w-5" />
        </AlertIcon>
        <AlertContent>
          <AlertHeader>Borderless (inherits dark context)</AlertHeader>
          <AlertDescription>
            This variant intentionally inherits dark-mode styling from its
            surroundings.
          </AlertDescription>
        </AlertContent>
        <Button variant="outline" size="sm" onPress={() => {}}>
          Action
        </Button>
      </Alert>
    </div>
  )
}

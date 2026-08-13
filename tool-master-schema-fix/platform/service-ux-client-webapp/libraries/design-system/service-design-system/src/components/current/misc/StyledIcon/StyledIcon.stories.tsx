import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScrollText } from 'lucide-react'
import { expect, within } from 'storybook/test'
import {
  STYLED_ICON_COLORS,
  StyledIcon,
  type StyledIconColor,
  type StyledIconShape,
  type StyledIconSize,
  type StyledIconVariant
} from './StyledIcon'

const COLORS: StyledIconColor[] = [...STYLED_ICON_COLORS]
const SHAPES: StyledIconShape[] = ['circle', 'square']

const VARIANTS: StyledIconVariant[] = ['filled', 'outline', 'bold']
const SIZES: StyledIconSize[] = ['micro', 'tiny', 'small', 'medium', 'large']

const meta = {
  title: 'Components/Current/Misc/StyledIcon',
  component: StyledIcon,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Token-driven icon container supporting filled, outline, and bold variants across semantic chart and status colors.'
      }
    }
  },
  tags: ['autodocs'],
  args: {
    variant: 'filled',
    shape: 'circle',
    size: 'medium',
    color: 'teal',
    children: <ScrollText aria-hidden />
  },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: VARIANTS
    },
    shape: {
      control: { type: 'select' },
      options: SHAPES
    },
    size: {
      control: { type: 'select' },
      options: SIZES
    },
    color: {
      control: { type: 'select' },
      options: COLORS
    },
    children: {
      control: false
    }
  }
} satisfies Meta<typeof StyledIcon>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {
  render: args => <StyledIcon {...args} />
}

export const AllColors: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {COLORS.map(color => (
        <div key={color} className="flex items-center gap-2">
          <StyledIcon variant="filled" size="medium" color={color}>
            <ScrollText aria-hidden />
          </StyledIcon>
          <span className="text-xs capitalize">{color}</span>
        </div>
      ))}
    </div>
  )
}

export const VariantComparison: Story = {
  render: () => {
    const sampleColors: StyledIconColor[] = [
      'teal',
      'warning',
      'neutral',
      'disabled'
    ]
    const variants: StyledIconVariant[] = ['filled', 'outline', 'bold']

    return (
      <div className="grid gap-3">
        {sampleColors.map(color => (
          <div key={color} className="flex items-center gap-3">
            <span className="w-16 text-xs capitalize">{color}</span>
            {variants.map(variant => (
              <StyledIcon
                key={`${color}-${variant}`}
                variant={variant}
                size="medium"
                color={color}
              >
                <ScrollText aria-hidden />
              </StyledIcon>
            ))}
          </div>
        ))}
      </div>
    )
  }
}

export const ShapeComparison: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'The square (rounded corner) shape added by AI-14900 alongside the default circle, with identical color and size coverage. Legacy color names (orange/green/blue/red/mono/yellow) normalize to the canonical Figma names.'
      }
    }
  },
  render: () => (
    <div className="grid gap-3">
      {SHAPES.map(shape => (
        <div key={shape} className="flex items-center gap-3">
          <span className="w-16 text-xs capitalize">{shape}</span>
          {COLORS.map(color => (
            <StyledIcon
              key={`${shape}-${color}`}
              shape={shape}
              size="medium"
              color={color}
              testIdKey={`${shape}-${color}`}
            >
              <ScrollText aria-hidden />
            </StyledIcon>
          ))}
        </div>
      ))}
      <StyledIcon shape="square" color="yellow" testIdKey="alias-check">
        <ScrollText aria-hidden />
      </StyledIcon>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const square = canvas
      .getAllByTestId('styled-icon--container')
      .find(el => el.getAttribute('data-testid-key') === 'square-success')
    const circle = canvas
      .getAllByTestId('styled-icon--container')
      .find(el => el.getAttribute('data-testid-key') === 'circle-success')
    await expect(square?.className).toContain('rounded-md')
    await expect(circle?.className).toContain('rounded-full')
    await expect(square?.className).toContain('bg-token-success-bg')

    // Deprecated alias normalizes to the canonical color
    const aliased = canvas
      .getAllByTestId('styled-icon--container')
      .find(el => el.getAttribute('data-testid-key') === 'alias-check')
    await expect(aliased?.getAttribute('data-color')).toBe('warning')
    await expect(aliased?.getAttribute('data-shape')).toBe('square')
  }
}

export const VariantSizeColorMatrix: Story = {
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        story:
          'Complete matrix showing every variant × size × color combination on a single page.'
      }
    }
  },
  render: () => (
    <div className="space-y-6 p-6">
      {VARIANTS.map(variant => (
        <div key={variant} className="space-y-3 rounded-lg border p-4">
          <h3 className="text-sm font-semibold capitalize">{variant}</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[50rem] border-collapse text-xs">
              <thead>
                <tr>
                  <th className="w-20 p-2 text-left font-medium">Size</th>
                  {COLORS.map(color => (
                    <th
                      key={`${variant}-${color}`}
                      className="p-2 text-center font-medium capitalize"
                    >
                      {color}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SIZES.map(size => (
                  <tr key={`${variant}-${size}`}>
                    <td className="p-2 font-medium capitalize">{size}</td>
                    {COLORS.map(color => (
                      <td
                        key={`${variant}-${size}-${color}`}
                        className="p-2 text-center"
                      >
                        <StyledIcon variant={variant} size={size} color={color}>
                          <ScrollText aria-hidden />
                        </StyledIcon>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  )
}

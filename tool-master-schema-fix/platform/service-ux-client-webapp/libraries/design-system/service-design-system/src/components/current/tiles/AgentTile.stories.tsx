import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  FileText,
  Scale as ScaleIcon,
  ScrollText as ScrollIcon,
  Stethoscope
} from 'lucide-react'
import { expect, fn, userEvent, within } from 'storybook/test'
import { StyledIcon } from '@/service-design-system/components/current/misc/StyledIcon'
import {
  AgentTile,
  ClinicalAgentTile,
  ContractAgentTile,
  DenialAgentTile,
  PolicyAgentTile
} from './AgentTile'
import { AgentTileList } from './AgentTileList'

const meta = {
  title: 'Components/Current/Tiles/AgentTile',
  component: AgentTile,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Clickable tile for agent findings with icon slot, chevron affordance, title, and two-line-clamped description. Includes variants and prebuilt wrappers for Denial, Clinical, Policy, and Contract agents.'
      }
    }
  },
  tags: ['autodocs'],
  args: {
    variant: 'clinical',
    title: 'Clinical Agent',
    description: 'Visit complexity not supported by documented findings.'
  },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['denial', 'clinical', 'policy', 'contract']
    },
    icon: {
      control: false
    },
    onClick: {
      action: 'clicked'
    }
  }
} satisfies Meta<typeof AgentTile>

export default meta
type Story = StoryObj<typeof meta>

export const AllVariants: Story = {
  render: () => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      <AgentTile
        variant="denial"
        icon={
          <StyledIcon variant="filled" size="tiny" color="brand">
            <ScaleIcon aria-hidden />
          </StyledIcon>
        }
        title="Denial Agent"
        description="Visit denied as not medically necessary under the applicable LCD."
      />
      <AgentTile
        variant="clinical"
        icon={
          <StyledIcon variant="filled" size="tiny" color="violet">
            <Stethoscope aria-hidden />
          </StyledIcon>
        }
        title="Clinical Agent"
        description="Visit complexity not supported by documented findings."
      />
      <AgentTile
        variant="policy"
        icon={
          <StyledIcon variant="filled" size="tiny" color="teal">
            <ScrollIcon aria-hidden />
          </StyledIcon>
        }
        title="Policy Agent"
        description="UHC policy requires MDM documentation for 99214."
      />
      <AgentTile
        variant="contract"
        icon={
          <StyledIcon variant="filled" size="tiny" color="info">
            <FileText aria-hidden />
          </StyledIcon>
        }
        title="Contract Agent"
        description="Diagnosis code does not map to moderate complexity level."
      />
    </div>
  )
}

export const DenialAgent: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Prebuilt `DenialAgentTile` (Scale icon, orange). The `play` test clicks the tile and asserts its `onClick` handler fires.'
      }
    }
  },
  args: {
    onClick: fn()
  },
  render: args => (
    <DenialAgentTile
      description="Visit denied as not medically necessary under the applicable LCD."
      onClick={args.onClick}
    />
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const tile = canvas.getByText('Denial Agent')

    await userEvent.click(tile)

    await expect(args.onClick).toHaveBeenCalledTimes(1)
  }
}

export const DescriptionClamp: Story = {
  args: {
    variant: 'contract',
    icon: (
      <StyledIcon variant="filled" size="tiny" color="info">
        <FileText aria-hidden />
      </StyledIcon>
    ),
    title: 'Contract Agent',
    description:
      'This is intentionally long to validate line clamp behavior. The component should only render two lines and apply an ellipsis overflow strategy when text exceeds available space in the tile.'
  }
}

export const PrebuiltVariants: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Prebuilt wrappers use default titles (`Denial Agent`, `Clinical Agent`, `Policy Agent`, `Contract Agent`). The Clinical/Policy/Contract titles can be localized via `agentTile` translations on `DesignSystemTranslationsProvider` (keys `clinicalTitle`, `policyTitle`, `contractTitle`); `Denial Agent` is currently a fixed title.'
      }
    }
  },
  render: () => (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
      <DenialAgentTile description="Visit denied as not medically necessary under the applicable LCD." />
      <ClinicalAgentTile description="Visit complexity not supported by documented findings." />
      <PolicyAgentTile description="UHC policy requires MDM documentation for 99214." />
      <ContractAgentTile description="Diagnosis code does not map to moderate complexity level." />
    </div>
  )
}

export const InResponsiveList: Story = {
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        story:
          'AgentTile can be composed inside AgentTileList for responsive 1/2/3 column layouts with token-based spacing.'
      }
    }
  },
  render: () => (
    <div className="w-full max-w-[54rem]">
      <AgentTileList>
        <DenialAgentTile description="Visit denied as not medically necessary under the applicable LCD." />
        <ClinicalAgentTile description="Visit complexity not supported by documented findings." />
        <PolicyAgentTile description="UHC policy requires MDM documentation for 99214." />
        <ContractAgentTile description="Diagnosis code does not map to moderate complexity level." />
        <ClinicalAgentTile description="History supports moderate complexity with additional lab review." />
        <PolicyAgentTile description="NCCI edits require additional supporting details." />
        <ContractAgentTile description="Contract language limits reimbursement for this modifier combination." />
      </AgentTileList>
    </div>
  )
}

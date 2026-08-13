import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  ClinicalAgentTile,
  ContractAgentTile,
  PolicyAgentTile
} from './AgentTile'
import { AgentTileList } from './AgentTileList'

const meta = {
  title: 'Components/Current/Tiles/AgentTileList',
  component: AgentTileList,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Responsive grid wrapper for AgentTile cards. Defaults to 1 column on mobile, 2 on md, and 3 on lg with a token-based 1rem gap.'
      }
    }
  },
  tags: ['autodocs'],
  args: {
    columns: 1,
    mdColumns: 2,
    lgColumns: 3,
    gap: 'var(--spacing-double-16,1rem)'
  },
  argTypes: {
    columns: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6]
    },
    mdColumns: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6]
    },
    lgColumns: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6]
    },
    gap: {
      control: { type: 'text' },
      description: 'CSS gap value applied to the grid container.'
    },
    children: {
      control: false
    }
  }
} satisfies Meta<typeof AgentTileList>

export default meta
type Story = StoryObj<typeof meta>

const sampleCards = (
  <>
    <ClinicalAgentTile description="Visit complexity not supported by documented findings." />
    <PolicyAgentTile description="UHC policy requires MDM documentation for 99214." />
    <ContractAgentTile description="Diagnosis code does not map to moderate complexity level." />
    <ClinicalAgentTile description="History supports moderate complexity with additional lab review." />
    <PolicyAgentTile description="NCCI edits require additional supporting details." />
    <ContractAgentTile description="Contract language limits reimbursement for this modifier combination." />
  </>
)

export const DefaultResponsive: Story = {
  render: args => (
    <div className="w-full max-w-[54rem]">
      <AgentTileList {...args}>{sampleCards}</AgentTileList>
    </div>
  )
}

export const CustomColumns: Story = {
  args: {
    columns: 2,
    mdColumns: 3,
    lgColumns: 4
  },
  render: args => (
    <div className="w-full max-w-[64rem]">
      <AgentTileList {...args}>{sampleCards}</AgentTileList>
    </div>
  )
}

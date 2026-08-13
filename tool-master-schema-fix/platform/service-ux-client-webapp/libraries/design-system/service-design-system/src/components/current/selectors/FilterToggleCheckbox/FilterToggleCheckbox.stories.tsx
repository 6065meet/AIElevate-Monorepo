import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, userEvent, within } from 'storybook/test'
import { FilterToggleCheckboxSelectors } from '@/service-design-system/selectors/components'
import { FilterToggleCheckbox } from './FilterToggleCheckbox'
import { FilterToggleCheckboxList } from './FilterToggleCheckboxList'

export default {
  component: FilterToggleCheckbox,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A checkbox used to toggle the visibility of a filter in a filter bar. Intended to be used inside a `FilterToggleCheckboxList`.'
      }
    }
  }
} satisfies Meta<typeof FilterToggleCheckbox>

// ---------------------------------------------------------------------------
// FilterToggleCheckbox stories
// ---------------------------------------------------------------------------

export const Unchecked: StoryObj<typeof FilterToggleCheckbox> = {
  render: () => {
    const [isSelected, setIsSelected] = useState(false)
    return (
      <FilterToggleCheckbox
        label="Patient Name"
        isSelected={isSelected}
        onChange={setIsSelected}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Container div carries the testId
    const container = canvas.getByTestId(FilterToggleCheckboxSelectors.checkbox)
    await expect(container).toBeVisible()
    // Actual checkbox input for checked state
    const input = within(container).getByRole('checkbox')
    await expect(input).not.toBeChecked()
  }
}

export const Checked: StoryObj<typeof FilterToggleCheckbox> = {
  render: () => {
    const [isSelected, setIsSelected] = useState(true)
    return (
      <FilterToggleCheckbox
        label="Patient Name"
        isSelected={isSelected}
        onChange={setIsSelected}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('checkbox', { name: 'Patient Name' })
    await expect(input).toBeChecked()
  }
}

export const ToggleInteraction: StoryObj<typeof FilterToggleCheckbox> = {
  name: 'Toggle interaction',
  render: () => {
    const [isSelected, setIsSelected] = useState(false)
    return (
      <FilterToggleCheckbox
        label="Payer"
        isSelected={isSelected}
        onChange={setIsSelected}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const input = canvas.getByRole('checkbox', { name: 'Payer' })

    await expect(input).not.toBeChecked()
    await userEvent.click(input)
    await expect(input).toBeChecked()
    await userEvent.click(input)
    await expect(input).not.toBeChecked()
  }
}

export const CustomTestId: StoryObj<typeof FilterToggleCheckbox> = {
  name: 'Custom testId',
  render: () => {
    const [isSelected, setIsSelected] = useState(false)
    return (
      <FilterToggleCheckbox
        label="Claim Status"
        isSelected={isSelected}
        onChange={setIsSelected}
        testId="my-custom-testid"
        testIdKey="claim-status"
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Custom testId should appear on the container
    const container = canvas.getByTestId('my-custom-testid')
    await expect(container).toBeVisible()
    // Default testId should NOT exist
    const defaultContainers = canvas.queryAllByTestId(
      FilterToggleCheckboxSelectors.checkbox
    )
    await expect(defaultContainers).toHaveLength(0)
  }
}

// ---------------------------------------------------------------------------
// FilterToggleCheckboxList stories
// ---------------------------------------------------------------------------

export const List: StoryObj<typeof FilterToggleCheckbox> = {
  name: 'FilterToggleCheckboxList',
  parameters: {
    docs: {
      description: {
        story:
          'Multiple `FilterToggleCheckbox` items wrapped in a `FilterToggleCheckboxList`.'
      }
    }
  },
  render: () => {
    const [selected, setSelected] = useState({
      patientName: true,
      payer: false,
      claimStatus: true,
      denialCodes: false
    })
    const toggle = (key: keyof typeof selected) =>
      setSelected(prev => ({ ...prev, [key]: !prev[key] }))
    return (
      <FilterToggleCheckboxList>
        <FilterToggleCheckbox
          label="Patient Name"
          isSelected={selected.patientName}
          onChange={() => toggle('patientName')}
        />
        <FilterToggleCheckbox
          label="Payer"
          isSelected={selected.payer}
          onChange={() => toggle('payer')}
        />
        <FilterToggleCheckbox
          label="Claim Status"
          isSelected={selected.claimStatus}
          onChange={() => toggle('claimStatus')}
        />
        <FilterToggleCheckbox
          label="Denial Codes"
          isSelected={selected.denialCodes}
          onChange={() => toggle('denialCodes')}
        />
      </FilterToggleCheckboxList>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // List container
    const list = canvas.getByTestId(FilterToggleCheckboxSelectors.list)
    await expect(list).toBeVisible()

    // Verify initial checked state via accessible roles
    const patientName = canvas.getByRole('checkbox', { name: 'Patient Name' })
    const payer = canvas.getByRole('checkbox', { name: 'Payer' })
    const claimStatus = canvas.getByRole('checkbox', { name: 'Claim Status' })
    const denialCodes = canvas.getByRole('checkbox', { name: 'Denial Codes' })

    await expect(patientName).toBeChecked()
    await expect(payer).not.toBeChecked()
    await expect(claimStatus).toBeChecked()
    await expect(denialCodes).not.toBeChecked()

    // Toggle payer on
    await userEvent.click(payer)
    await expect(payer).toBeChecked()

    // Toggle patient name off
    await userEvent.click(patientName)
    await expect(patientName).not.toBeChecked()
  }
}

export const ListCustomTestId: StoryObj<typeof FilterToggleCheckbox> = {
  name: 'FilterToggleCheckboxList — custom testId',
  render: () => {
    const [isSelected, setIsSelected] = useState(false)
    return (
      <FilterToggleCheckboxList
        testId="my-filter-list"
        testIdKey="accounts-filters"
      >
        <FilterToggleCheckbox
          label="Role"
          isSelected={isSelected}
          onChange={setIsSelected}
        />
      </FilterToggleCheckboxList>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const list = canvas.getByTestId('my-filter-list')
    await expect(list).toBeVisible()
    // Default testId should NOT exist
    const defaultLists = canvas.queryAllByTestId(
      FilterToggleCheckboxSelectors.list
    )
    await expect(defaultLists).toHaveLength(0)
  }
}

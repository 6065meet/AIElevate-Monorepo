import type { Meta, StoryObj } from '@storybook/react'
import { useState } from 'react'
import type { Selection } from 'react-aria-components'

import { ListBox, ListBoxHeader, ListBoxItem, ListBoxSection } from './ListBox'

const meta = {
  title: 'Components/Collections/ListBox',
  component: ListBox,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A ListBox component with configurable selection display modes.'
      }
    }
  },
  tags: ['autodocs']
} satisfies Meta<typeof ListBox>

export default meta
type Story = StoryObj<typeof meta>

export const BackgroundSelection: Story = {
  render: () => {
    const [selected, setSelected] = useState<Selection>(new Set(['item-2']))

    return (
      <div className="w-72">
        <ListBox
          aria-label="Options with background selection"
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={setSelected}
        >
          <ListBoxItem id="item-1">Option 1</ListBoxItem>
          <ListBoxItem id="item-2">Option 2 (Selected)</ListBoxItem>
          <ListBoxItem id="item-3">Option 3</ListBoxItem>
          <ListBoxItem id="item-4">Option 4</ListBoxItem>
        </ListBox>
      </div>
    )
  }
}

export const CheckIconSelection: Story = {
  render: () => {
    const [selected, setSelected] = useState<Selection>(new Set(['item-2']))

    return (
      <div className="w-72">
        <ListBox
          aria-label="Options with check icon selection"
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={setSelected}
        >
          <ListBoxItem id="item-1" selectionDisplayMode="check">
            Option 1
          </ListBoxItem>
          <ListBoxItem id="item-2" selectionDisplayMode="check">
            Option 2 (Selected)
          </ListBoxItem>
          <ListBoxItem id="item-3" selectionDisplayMode="check">
            Option 3
          </ListBoxItem>
          <ListBoxItem id="item-4" selectionDisplayMode="check">
            Option 4
          </ListBoxItem>
        </ListBox>
      </div>
    )
  }
}

export const WithSections: Story = {
  render: () => {
    const [selected, setSelected] = useState<Selection>(
      new Set(['fruit-2', 'vegetable-1'])
    )

    return (
      <div className="w-72">
        <ListBox
          aria-label="Grouped options"
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={setSelected}
        >
          <ListBoxSection>
            <ListBoxHeader>Fruits</ListBoxHeader>
            <ListBoxItem id="fruit-1">Apple</ListBoxItem>
            <ListBoxItem id="fruit-2">Banana (Selected)</ListBoxItem>
            <ListBoxItem id="fruit-3">Orange</ListBoxItem>
          </ListBoxSection>
          <ListBoxSection>
            <ListBoxHeader>Vegetables</ListBoxHeader>
            <ListBoxItem id="vegetable-1">Carrot (Selected)</ListBoxItem>
            <ListBoxItem id="vegetable-2">Broccoli</ListBoxItem>
            <ListBoxItem id="vegetable-3">Spinach</ListBoxItem>
          </ListBoxSection>
        </ListBox>
      </div>
    )
  }
}

export const SingleSelection: Story = {
  render: () => {
    const [selected, setSelected] = useState('item-2')

    return (
      <div className="w-72">
        <ListBox
          aria-label="Single selection options"
          selectionMode="single"
          selectedKeys={[selected]}
          onSelectionChange={keys => {
            const selectedKey = Array.from(keys)[0]
            setSelected(selectedKey.toString())
          }}
        >
          <ListBoxItem id="item-1">Option 1</ListBoxItem>
          <ListBoxItem id="item-2">Option 2 (Selected)</ListBoxItem>
          <ListBoxItem id="item-3">Option 3</ListBoxItem>
          <ListBoxItem id="item-4">Option 4</ListBoxItem>
        </ListBox>
      </div>
    )
  }
}

export const DisabledItems: Story = {
  render: () => {
    const [selected, setSelected] = useState<Selection>(new Set(['item-2']))

    return (
      <div className="w-72">
        <ListBox
          aria-label="Options with disabled items"
          selectionMode="multiple"
          selectedKeys={selected}
          onSelectionChange={setSelected}
          disabledKeys={['item-3']}
        >
          <ListBoxItem id="item-1">Option 1</ListBoxItem>
          <ListBoxItem id="item-2">Option 2 (Selected)</ListBoxItem>
          <ListBoxItem id="item-3">Option 3 (Disabled)</ListBoxItem>
          <ListBoxItem id="item-4">Option 4</ListBoxItem>
        </ListBox>
      </div>
    )
  }
}

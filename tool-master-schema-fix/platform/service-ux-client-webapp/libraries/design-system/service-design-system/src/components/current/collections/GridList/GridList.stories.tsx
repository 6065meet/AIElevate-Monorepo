import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import type { Key } from 'react-aria-components'
import { useDragAndDrop } from 'react-aria-components'
import { useListData } from 'react-stately'
import { GridList, GridListItem } from './GridList'

// Sample data for the stories
interface Pokemon {
  id: string
  name: string
  type: string
}

const pokemonData: Pokemon[] = [
  { id: '1', name: 'Charizard', type: 'Fire/Flying' },
  { id: '2', name: 'Blastoise', type: 'Water' },
  { id: '3', name: 'Venusaur', type: 'Grass/Poison' },
  { id: '4', name: 'Pikachu', type: 'Electric' },
  { id: '5', name: 'Jigglypuff', type: 'Normal/Fairy' },
  { id: '6', name: 'Mewtwo', type: 'Psychic' }
]

interface File {
  id: string
  name: string
  type: string
}

const fileData: File[] = [
  { id: '1', name: 'Games', type: 'Folder' },
  { id: '2', name: 'Program Files', type: 'Folder' },
  { id: '3', name: 'bootmgr', type: 'System File' },
  { id: '4', name: 'log.txt', type: 'Text File' }
]

interface AdobeApp {
  id: string
  name: string
}

interface AdobeAppWithDisabled {
  id: string
  name: string
  disabled: boolean
}

interface AdobeAppWithDraggable {
  id: string
  name: string
  isDraggable: boolean
}

const meta: Meta<typeof GridList> = {
  title: 'Components/Collections/GridList',
  component: GridList,
  parameters: {
    layout: 'padded'
  },
  tags: ['autodocs'],
  argTypes: {
    selectionMode: {
      control: 'select',
      options: ['none', 'single', 'multiple']
    },
    selectionBehavior: {
      control: 'select',
      options: ['toggle', 'replace']
    }
  }
}

export default meta

type Story = StoryObj<typeof GridList>

export const Basic: Story = {
  render: () => (
    <GridList aria-label="Pokemon list">
      <GridListItem id="charizard">Charizard</GridListItem>
      <GridListItem id="blastoise">Blastoise</GridListItem>
      <GridListItem id="venusaur">Venusaur</GridListItem>
      <GridListItem id="pikachu">Pikachu</GridListItem>
    </GridList>
  )
}

export const DynamicContent: Story = {
  render: () => (
    <GridList aria-label="File list" items={fileData}>
      {item => (
        <GridListItem id={item.id}>
          <div className="flex justify-between items-center w-full">
            <span>{item.name}</span>
            <span className="text-sm text-muted-foreground">{item.type}</span>
          </div>
        </GridListItem>
      )}
    </GridList>
  )
}

export const SingleSelection: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Selected: {Array.from(selectedKeys).join(', ')}
        </p>
        <GridList
          aria-label="Pokemon list with single selection"
          selectionMode="single"
          selectedKeys={selectedKeys}
          onSelectionChange={keys =>
            setSelectedKeys(new Set(keys as Set<string>))
          }
        >
          <GridListItem id="charizard">Charizard</GridListItem>
          <GridListItem id="blastoise">Blastoise</GridListItem>
          <GridListItem id="venusaur">Venusaur</GridListItem>
          <GridListItem id="pikachu">Pikachu</GridListItem>
        </GridList>
      </div>
    )
  }
}

export const MultipleSelection: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Selected: {Array.from(selectedKeys).join(', ')}
        </p>
        <GridList
          aria-label="Pokemon list with multiple selection"
          selectionMode="multiple"
          selectedKeys={selectedKeys}
          onSelectionChange={keys =>
            setSelectedKeys(new Set(keys as Set<string>))
          }
        >
          <GridListItem id="charizard">Charizard</GridListItem>
          <GridListItem id="blastoise">Blastoise</GridListItem>
          <GridListItem id="venusaur">Venusaur</GridListItem>
          <GridListItem id="pikachu">Pikachu</GridListItem>
        </GridList>
      </div>
    )
  }
}

export const DisallowEmptySelection: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
      new Set(['charizard'])
    )

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Selected: {Array.from(selectedKeys).join(', ')}
        </p>
        <GridList
          aria-label="Pokemon list with disallow empty selection"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={selectedKeys}
          onSelectionChange={keys =>
            setSelectedKeys(new Set(keys as Set<string>))
          }
        >
          <GridListItem id="charizard">Charizard</GridListItem>
          <GridListItem id="blastoise">Blastoise</GridListItem>
          <GridListItem id="venusaur">Venusaur</GridListItem>
          <GridListItem id="pikachu">Pikachu</GridListItem>
        </GridList>
      </div>
    )
  }
}

export const WithActions: Story = {
  render: () => {
    const handleAction = (key: Key) => {
      alert(`Action triggered for: ${key}`)
    }

    return (
      <GridList aria-label="File list with actions" onAction={handleAction}>
        <GridListItem id="games">
          <div className="flex justify-between items-center w-full">
            <span>Games</span>
            <span className="text-sm text-muted-foreground">Folder</span>
          </div>
        </GridListItem>
        <GridListItem id="program-files">
          <div className="flex justify-between items-center w-full">
            <span>Program Files</span>
            <span className="text-sm text-muted-foreground">Folder</span>
          </div>
        </GridListItem>
        <GridListItem id="bootmgr">
          <div className="flex justify-between items-center w-full">
            <span>bootmgr</span>
            <span className="text-sm text-muted-foreground">System File</span>
          </div>
        </GridListItem>
        <GridListItem id="log">
          <div className="flex justify-between items-center w-full">
            <span>log.txt</span>
            <span className="text-sm text-muted-foreground">Text File</span>
          </div>
        </GridListItem>
      </GridList>
    )
  }
}

export const DisabledItems: Story = {
  render: () => (
    <GridList aria-label="Pokemon list with disabled items">
      <GridListItem id="charizard">Charizard</GridListItem>
      <GridListItem id="blastoise" isDisabled>
        Blastoise (Disabled)
      </GridListItem>
      <GridListItem id="venusaur">Venusaur</GridListItem>
      <GridListItem id="pikachu" isDisabled>
        Pikachu (Disabled)
      </GridListItem>
    </GridList>
  )
}

export const EmptyState: Story = {
  render: () => <GridList aria-label="Empty list">{/* No items */}</GridList>
}

export const WithComplexContent: Story = {
  render: () => (
    <GridList
      aria-label="Pokemon list with complex content"
      items={pokemonData}
    >
      {pokemon => (
        <GridListItem id={pokemon.id}>
          <div className="flex items-center gap-3 w-full">
            <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
              <span className="text-sm font-medium text-primary">
                {pokemon.name.charAt(0)}
              </span>
            </div>
            <div className="flex-1">
              <div className="font-medium">{pokemon.name}</div>
              <div className="text-sm text-muted-foreground">
                {pokemon.type}
              </div>
            </div>
          </div>
        </GridListItem>
      )}
    </GridList>
  )
}

// Drag and Drop Stories
export const DragWithinList: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const list = useListData({
      initialItems: [
        { id: '1', name: 'Adobe Photoshop' },
        { id: '2', name: 'Adobe XD' },
        { id: '3', name: 'Adobe Dreamweaver' },
        { id: '4', name: 'Adobe InDesign' },
        { id: '5', name: 'Adobe Connect' }
      ]
    })

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { dragAndDropHooks } = useDragAndDrop({
      getItems: keys => [...keys].map(key => ({ 'text/plain': String(key) })),
      onReorder(e) {
        if (e.target.dropPosition === 'before') {
          list.moveBefore(e.target.key, e.keys)
        } else if (e.target.dropPosition === 'after') {
          list.moveAfter(e.target.key, e.keys)
        }
      }
    })

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Drag and drop items to reorder them within the list. Grab the grip
          handle on the left to drag items.
        </p>
        <GridList
          aria-label="Draggable Adobe apps list"
          items={list.items}
          dragAndDropHooks={dragAndDropHooks}
        >
          {(item: AdobeApp) => <GridListItem>{item.name}</GridListItem>}
        </GridList>
      </div>
    )
  }
}

export const DragWithDisabledItems: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const list = useListData({
      initialItems: [
        { id: '1', name: 'Adobe Photoshop', disabled: false },
        { id: '2', name: 'Adobe XD', disabled: true },
        { id: '3', name: 'Adobe Dreamweaver', disabled: false },
        { id: '4', name: 'Adobe InDesign', disabled: false },
        { id: '5', name: 'Adobe Connect', disabled: true }
      ]
    })

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { dragAndDropHooks } = useDragAndDrop({
      getItems: keys => [...keys].map(key => ({ 'text/plain': String(key) })),
      onReorder(e) {
        if (e.target.dropPosition === 'before') {
          list.moveBefore(e.target.key, e.keys)
        } else if (e.target.dropPosition === 'after') {
          list.moveAfter(e.target.key, e.keys)
        }
      }
    })

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Drag and drop items to reorder them. Disabled items (grayed out)
          cannot be dragged but can still be drop targets.
        </p>
        <GridList
          aria-label="Draggable Adobe apps list with disabled items"
          items={list.items}
          dragAndDropHooks={dragAndDropHooks}
        >
          {(item: AdobeAppWithDisabled) => (
            <GridListItem isDisabled={item.disabled}>
              {item.name}
              {item.disabled && ' (Disabled)'}
            </GridListItem>
          )}
        </GridList>
      </div>
    )
  }
}

export const DragWithMultipleSelectionAndDisabledItems: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const list = useListData({
      initialItems: [
        { id: '1', name: 'Adobe Photoshop', disabled: false },
        { id: '2', name: 'Adobe XD', disabled: true },
        { id: '3', name: 'Adobe Dreamweaver', disabled: false },
        { id: '4', name: 'Adobe InDesign', disabled: false },
        { id: '5', name: 'Adobe Connect', disabled: true },
        { id: '6', name: 'Adobe Illustrator', disabled: false }
      ]
    })

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set())

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { dragAndDropHooks } = useDragAndDrop({
      getItems: keys => [...keys].map(key => ({ 'text/plain': String(key) })),
      onReorder(e) {
        if (e.target.dropPosition === 'before') {
          list.moveBefore(e.target.key, e.keys)
        } else if (e.target.dropPosition === 'after') {
          list.moveAfter(e.target.key, e.keys)
        }
      }
    })

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Selected: {Array.from(selectedKeys).join(', ')}
        </p>
        <p className="text-sm text-muted-foreground">
          Use multiple selection to select items, then drag them to reorder.
          Disabled items (grayed out) cannot be selected or dragged but can be
          drop targets.
        </p>
        <GridList
          aria-label="Draggable Adobe apps list with multiple selection and disabled items"
          items={list.items}
          dragAndDropHooks={dragAndDropHooks}
          selectionMode="multiple"
          selectedKeys={selectedKeys}
          onSelectionChange={keys =>
            setSelectedKeys(new Set(keys as Set<string>))
          }
        >
          {(item: AdobeAppWithDisabled) => (
            <GridListItem isDisabled={item.disabled}>
              {item.name}
              {item.disabled && ' (Disabled)'}
            </GridListItem>
          )}
        </GridList>
      </div>
    )
  }
}

export const DragWithSelectivelyDraggableItems: Story = {
  render: () => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const list = useListData({
      initialItems: [
        { id: '1', name: 'Adobe Photoshop', isDraggable: true },
        { id: '2', name: 'Adobe XD', isDraggable: false },
        { id: '3', name: 'Adobe Dreamweaver', isDraggable: true },
        { id: '4', name: 'Adobe InDesign', isDraggable: false },
        { id: '5', name: 'Adobe Connect', isDraggable: true }
      ]
    })

    // eslint-disable-next-line react-hooks/rules-of-hooks
    const { dragAndDropHooks } = useDragAndDrop({
      getItems: keys =>
        [...keys]
          .filter(key => list.getItem(key)?.isDraggable !== false)
          .map(key => ({ 'text/plain': String(key) })),
      onReorder(e) {
        if (e.target.dropPosition === 'before') {
          list.moveBefore(e.target.key, e.keys)
        } else if (e.target.dropPosition === 'after') {
          list.moveAfter(e.target.key, e.keys)
        }
      }
    })

    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Some items have dragging disabled individually using the{' '}
          <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">
            isDraggable=false
          </code>{' '}
          prop. Items without drag handles cannot be dragged, but can still be
          drop targets.
        </p>
        <GridList
          aria-label="Adobe apps list with selective dragging"
          items={list.items}
          dragAndDropHooks={dragAndDropHooks}
        >
          {(item: AdobeAppWithDraggable) => (
            <GridListItem key={item.id}>
              {item.name}
              {!item.isDraggable && ' (Not Draggable)'}
            </GridListItem>
          )}
        </GridList>
      </div>
    )
  }
}

import type { Meta, StoryObj } from '@storybook/react'
import { Cell, Column, Row, Table, TableBody, TableHeader } from './Table'

const meta: Meta<typeof Table> = {
  title: 'Components/Tables/Table',
  component: Table,
  parameters: {
    layout: 'padded'
  },
  tags: ['autodocs']
}

export default meta
type Story = StoryObj<typeof meta>

const sampleData = [
  { id: 1, name: 'John Doe', email: 'john@example.com', role: 'Admin' },
  { id: 2, name: 'Jane Smith', email: 'jane@example.com', role: 'User' },
  { id: 3, name: 'Bob Johnson', email: 'bob@example.com', role: 'Editor' },
  { id: 4, name: 'Alice Brown', email: 'alice@example.com', role: 'User' }
]

const comparisonRows = [
  {
    id: 'documentation',
    category: 'Documentation',
    thisClaim: 'Not available',
    recommendation: ['Updated progress note', 'Corrected diagnosis worksheet']
  },
  {
    id: 'procedure',
    category: 'Procedure',
    thisClaim: '99214 - Office/outpatient visit',
    recommendation: ['99213 - Office/outpatient visit, low complexity']
  },
  {
    id: 'diagnosis',
    category: 'Diagnosis',
    thisClaim: 'M54.50 - Low back pain, unspecified',
    recommendation: ['M54.51 - Vertebrogenic low back pain']
  }
]

export const Default: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <Row>
          <Column>ID</Column>
          <Column>Name</Column>
          <Column>Email</Column>
          <Column>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {sampleData.map(item => (
          <Row key={item.id}>
            <Cell>{item.id}</Cell>
            <Cell>{item.name}</Cell>
            <Cell>{item.email}</Cell>
            <Cell>{item.role}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const WithEmphasizedHeader: Story = {
  render: () => (
    <Table>
      <TableHeader isEmphasized>
        <Row>
          <Column>ID</Column>
          <Column>Name</Column>
          <Column>Email</Column>
          <Column>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {sampleData.map(item => (
          <Row key={item.id}>
            <Cell>{item.id}</Cell>
            <Cell>{item.name}</Cell>
            <Cell>{item.email}</Cell>
            <Cell>{item.role}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const WithStripedCells: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <Row>
          <Column isStriped>ID</Column>
          <Column isStriped>Name</Column>
          <Column isStriped>Email</Column>
          <Column isStriped>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {sampleData.map(item => (
          <Row key={item.id}>
            <Cell isStriped>{item.id}</Cell>
            <Cell isStriped>{item.name}</Cell>
            <Cell isStriped>{item.email}</Cell>
            <Cell isStriped>{item.role}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const TableLevelEmphasizedHeader: Story = {
  render: () => (
    <Table isHeaderEmphasized>
      <TableHeader>
        <Row>
          <Column>ID</Column>
          <Column>Name</Column>
          <Column>Email</Column>
          <Column>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {sampleData.map(item => (
          <Row key={item.id}>
            <Cell>{item.id}</Cell>
            <Cell>{item.name}</Cell>
            <Cell>{item.email}</Cell>
            <Cell>{item.role}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const TableLevelStriped: Story = {
  render: () => (
    <Table isStriped>
      <TableHeader>
        <Row>
          <Column>ID</Column>
          <Column>Name</Column>
          <Column>Email</Column>
          <Column>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {sampleData.map(item => (
          <Row key={item.id}>
            <Cell>{item.id}</Cell>
            <Cell>{item.name}</Cell>
            <Cell>{item.email}</Cell>
            <Cell>{item.role}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const TableLevelBothFeatures: Story = {
  render: () => (
    <Table isStriped isHeaderEmphasized>
      <TableHeader>
        <Row>
          <Column>ID</Column>
          <Column>Name</Column>
          <Column>Email</Column>
          <Column>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {sampleData.map(item => (
          <Row key={item.id}>
            <Cell>{item.id}</Cell>
            <Cell>{item.name}</Cell>
            <Cell>{item.email}</Cell>
            <Cell>{item.role}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const OverrideTableLevelProps: Story = {
  render: () => (
    <Table isStriped isHeaderEmphasized>
      <TableHeader>
        <Row>
          <Column>ID</Column>
          <Column isStriped={false}>Name (No Stripe)</Column>
          <Column>Email</Column>
          <Column>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {sampleData.map(item => (
          <Row key={item.id}>
            <Cell>{item.id}</Cell>
            <Cell isStriped={false}>{item.name}</Cell>
            <Cell>{item.email}</Cell>
            <Cell>{item.role}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const CustomContainerProps: Story = {
  render: () => (
    <Table
      containerProps={{
        className: 'max-h-64 border rounded-lg',
        style: { maxWidth: '600px' }
      }}
    >
      <TableHeader isEmphasized>
        <Row>
          <Column>ID</Column>
          <Column>Name</Column>
          <Column>Email</Column>
          <Column>Role</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 3 }, (_, repetition) =>
          sampleData.map(item => {
            const repeatedItemId = `${item.id}-${repetition + 1}`

            return (
              <Row key={repeatedItemId}>
                <Cell>{repeatedItemId}</Cell>
                <Cell>{item.name}</Cell>
                <Cell>{item.email}</Cell>
                <Cell>{item.role}</Cell>
              </Row>
            )
          })
        )}
      </TableBody>
    </Table>
  )
}

export const ComparisonVariant: Story = {
  render: () => (
    <Table variant="comparison">
      <TableHeader>
        <Row>
          <Column width={{ md: '10rem' }}>Category</Column>
          <Column>This Claim</Column>
          <Column>Recommendation</Column>
        </Row>
      </TableHeader>
      <TableBody>
        {comparisonRows.map(row => (
          <Row key={row.id}>
            <Column isColumnHeader={false} isRowHeader>
              {row.category}
            </Column>
            <Cell>{row.thisClaim}</Cell>
            <Cell tone="positive" toneIntensity="extra-light">
              <div className="grid gap-2">
                {row.recommendation.map(item => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  )
}

export const ComparisonResponsiveStacked: Story = {
  render: () => (
    <div className="max-w-3xl">
      <Table variant="comparison" responsiveMode="stack" stackAt="md">
        <TableHeader>
          <Row>
            <Column width={{ md: '10rem' }}>Category</Column>
            <Column>This Claim</Column>
            <Column>Recommendation</Column>
          </Row>
        </TableHeader>
        <TableBody>
          {comparisonRows.map(row => (
            <Row key={row.id}>
              <Column isColumnHeader={false} isRowHeader>
                {row.category}
              </Column>
              <Cell stackLabel="This Claim">{row.thisClaim}</Cell>
              <Cell
                stackLabel="Recommendation"
                tone="positive"
                toneIntensity="extra-light"
              >
                <div className="grid gap-2">
                  {row.recommendation.map(item => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </Cell>
            </Row>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

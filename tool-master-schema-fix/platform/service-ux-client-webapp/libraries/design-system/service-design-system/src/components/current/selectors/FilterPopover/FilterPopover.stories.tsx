import type { Meta, StoryObj } from '@storybook/react-vite'
import { useMemo, useState } from 'react'
import {
  BasicSelect,
  FilterPopover,
  SelectItem,
  TextField
} from '@/service-design-system/index'

const PAYER_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'blue-cross', label: 'Blue Cross' },
  { id: 'aetna', label: 'Aetna' },
  { id: 'uhc', label: 'UnitedHealthcare' }
] as const

const STATUS_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: 'denied', label: 'Denied' },
  { id: 'pending', label: 'Pending Review' },
  { id: 'resolved', label: 'Resolved' }
] as const

const REVENUE_OPTIONS = [
  { id: 'all', label: 'All' },
  { id: '0-10000', label: '$0 - $10K' },
  { id: '10000-50000', label: '$10K - $50K' },
  { id: '50000-100000', label: '$50K - $100K' },
  { id: '100000+', label: '$100K+' }
] as const

function FilterPopoverInteractiveStory() {
  const [payer, setPayer] = useState<string>('all')
  const [status, setStatus] = useState<string>('all')
  const [potentialRevenue, setPotentialRevenue] = useState<string>('all')
  const [claimId, setClaimId] = useState<string>('')

  const activeFilterCount = useMemo(() => {
    let count = 0

    if (payer !== 'all') {
      count += 1
    }

    if (status !== 'all') {
      count += 1
    }

    if (potentialRevenue !== 'all') {
      count += 1
    }

    if (claimId.trim().length > 0) {
      count += 1
    }

    return count
  }, [payer, status, potentialRevenue, claimId])

  const rows = useMemo(
    () => [
      {
        key: 'potential-revenue',
        label: 'Potential Revenue',
        control: (
          <BasicSelect
            value={potentialRevenue}
            onChange={value => {
              setPotentialRevenue(String(value ?? 'all'))
            }}
            aria-label="Potential Revenue"
            className="w-full"
          >
            {REVENUE_OPTIONS.map(option => (
              <SelectItem key={option.id} id={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </BasicSelect>
        )
      },
      {
        key: 'payer',
        label: 'Payer',
        control: (
          <BasicSelect
            value={payer}
            onChange={value => {
              setPayer(String(value ?? 'all'))
            }}
            aria-label="Payer"
            className="w-full"
          >
            {PAYER_OPTIONS.map(option => (
              <SelectItem key={option.id} id={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </BasicSelect>
        )
      },
      {
        key: 'status',
        label: 'Status',
        control: (
          <BasicSelect
            value={status}
            onChange={value => {
              setStatus(String(value ?? 'all'))
            }}
            aria-label="Status"
            className="w-full"
          >
            {STATUS_OPTIONS.map(option => (
              <SelectItem key={option.id} id={option.id}>
                {option.label}
              </SelectItem>
            ))}
          </BasicSelect>
        )
      },
      {
        key: 'claim-id',
        label: 'Claim ID',
        control: (
          <TextField
            value={claimId}
            onChange={setClaimId}
            placeholder="All"
            aria-label="Claim ID"
            className="w-full"
          />
        )
      }
    ],
    [payer, status, potentialRevenue, claimId]
  )

  return (
    <div className="flex h-[22rem] items-start justify-center pt-8">
      <FilterPopover
        rows={rows}
        activeFilterCount={activeFilterCount}
        onClearAllFilters={() => {
          setPayer('all')
          setStatus('all')
          setPotentialRevenue('all')
          setClaimId('')
        }}
      />
    </div>
  )
}

function FilterPopoverLongLabelsStory() {
  const [potentialRevenue, setPotentialRevenue] = useState<string>('All')
  const [payer, setPayer] = useState<string>('All')
  const [status, setStatus] = useState<string>('All')
  const [claimId, setClaimId] = useState<string>('All')

  const rows = useMemo(
    () => [
      {
        key: 'potential-revenue',
        label: 'Potential Revenue',
        control: (
          <TextField
            value={potentialRevenue}
            onChange={setPotentialRevenue}
            aria-label="Potential Revenue"
            className="w-full"
          />
        )
      },
      {
        key: 'payer',
        label: 'Payer Name',
        control: (
          <TextField
            value={payer}
            onChange={setPayer}
            aria-label="Payer Name"
            className="w-full"
          />
        )
      },
      {
        key: 'status',
        label: 'Current Status',
        control: (
          <TextField
            value={status}
            onChange={setStatus}
            aria-label="Current Status"
            className="w-full"
          />
        )
      },
      {
        key: 'claim-id',
        label: 'Claim Identifier',
        control: (
          <TextField
            value={claimId}
            onChange={setClaimId}
            aria-label="Claim Identifier"
            className="w-full"
          />
        )
      }
    ],
    [potentialRevenue, payer, status, claimId]
  )

  return (
    <div className="flex h-[20rem] items-start justify-center pt-8">
      <FilterPopover
        rows={rows}
        activeFilterCount={0}
        onClearAllFilters={() => {
          setPotentialRevenue('All')
          setPayer('All')
          setStatus('All')
          setClaimId('All')
        }}
      />
    </div>
  )
}

export default {
  component: FilterPopover,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'FilterPopover is a UI-only container that standardizes a Filter trigger button, active-count badge, clear-all action, and two-column filter rows for arbitrary filter controls.'
      }
    }
  }
} satisfies Meta<typeof FilterPopover>

export const Interactive: StoryObj<typeof FilterPopover> = {
  render: () => <FilterPopoverInteractiveStory />
}

export const LongLabelAlignment: StoryObj<typeof FilterPopover> = {
  render: () => <FilterPopoverLongLabelsStory />
}

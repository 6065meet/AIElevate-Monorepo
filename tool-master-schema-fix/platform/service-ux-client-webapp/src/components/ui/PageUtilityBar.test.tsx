import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { wrapper } from '@/src/test/TestWrapper'
import { PageUtilityBar } from './PageUtilityBar'

describe('PageUtilityBar', () => {
  it('renders the copy button when copy text is available', () => {
    render(<PageUtilityBar title="Claim 001" copyText="001" />, { wrapper })

    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
    expect(
      screen.queryByTestId('page-utility-bar-copy-skeleton')
    ).not.toBeInTheDocument()
  })

  it('renders a skeleton instead of the copy button while copy text is loading', () => {
    render(
      <PageUtilityBar title="Claim 001" copyText={{ isLoading: true }} />,
      {
        wrapper
      }
    )

    expect(
      screen.queryByRole('button', { name: 'Copy' })
    ).not.toBeInTheDocument()

    expect(screen.getByTestId('skeleton--root')).toBeInTheDocument()
  })

  it('renders neither a copy button nor a skeleton when copy text is undefined', () => {
    render(<PageUtilityBar title="Claim 001" />, { wrapper })

    expect(
      screen.queryByRole('button', { name: 'Copy' })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('page-utility-bar-copy-skeleton')
    ).not.toBeInTheDocument()
  })
})

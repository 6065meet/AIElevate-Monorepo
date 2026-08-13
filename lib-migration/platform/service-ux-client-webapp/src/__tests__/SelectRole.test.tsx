import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SelectRole from '../components/ui/SelectRole'
import { TestWrapper } from '../test/TestWrapper'

// Mock the design system components
vi.mock('@ailevate/design-system', () => {
  return {
    BasicSelect: ({
      label,
      selectedKey,
      onSelectionChange,
      placeholder,
      isDisabled,
      children,
      ...props
    }: any) => (
      <div>
        <label htmlFor="role-select">{label}</label>
        <select
          id="role-select"
          data-testid={props['data-testid'] || 'select-role'}
          value={selectedKey || ''}
          onChange={e => onSelectionChange(e.target.value)}
          placeholder={placeholder}
          disabled={isDisabled}
          {...props}
        >
          <option value="">{placeholder}</option>
          {children}
        </select>
      </div>
    ),
    ListBoxItem: ({ id, textValue, children }: any) => (
      <option value={id} data-text-value={textValue}>
        {children}
      </option>
    )
  }
})

describe('SelectRole', () => {
  const mockOnSelectionChange = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders correctly with default props', () => {
    render(
      <TestWrapper>
        <SelectRole roleId="" onSelectionChange={mockOnSelectionChange} />
      </TestWrapper>
    )

    const selectElement = screen.getByTestId('select-role')
    expect(selectElement).toBeInTheDocument()
    expect(selectElement).not.toBeDisabled()
  })

  it('renders with selected role', () => {
    render(
      <TestWrapper>
        <SelectRole
          roleId="role_admin"
          onSelectionChange={mockOnSelectionChange}
        />
      </TestWrapper>
    )

    const selectElement = screen.getByTestId('select-role')
    expect(selectElement).toHaveValue('role_admin')
  })

  it('renders in disabled state', () => {
    render(
      <TestWrapper>
        <SelectRole
          roleId=""
          onSelectionChange={mockOnSelectionChange}
          isDisabled={true}
        />
      </TestWrapper>
    )

    const selectElement = screen.getByTestId('select-role')
    expect(selectElement).toBeDisabled()
  })

  it('calls onSelectionChange when a role is selected', () => {
    render(
      <TestWrapper>
        <SelectRole roleId="" onSelectionChange={mockOnSelectionChange} />
      </TestWrapper>
    )

    const selectElement = screen.getByTestId('select-role')
    fireEvent.change(selectElement, { target: { value: 'role_contributor' } })

    expect(mockOnSelectionChange).toHaveBeenCalledWith('role_contributor')
  })

  it('passes through additional props to BasicSelect', () => {
    render(
      <TestWrapper>
        <SelectRole
          roleId=""
          onSelectionChange={mockOnSelectionChange}
          data-testid="custom-test-id"
          aria-label="Select user role"
        />
      </TestWrapper>
    )

    const selectElement = screen.getByTestId('custom-test-id')
    expect(selectElement).toHaveAttribute('data-testid', 'custom-test-id')
    expect(selectElement).toHaveAttribute('aria-label', 'Select user role')
  })
})

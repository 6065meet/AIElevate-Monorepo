import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EMPTY_VALUE_DISPLAY } from '@/service-design-system/components/current/misc/DisplayValue/DisplayValue'
import { TestWrapper } from '@/src/test/TestWrapper'
import PatientIdDisplay from '../PatientIdDisplay'

describe('PatientIdDisplay', () => {
  const VALID_UUID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11'

  it('should render the UUID when a valid patient ID is provided', () => {
    render(
      <TestWrapper>
        <PatientIdDisplay value={VALID_UUID} />
      </TestWrapper>
    )

    expect(screen.getByText(VALID_UUID)).toBeInTheDocument()
  })

  it('should render the missing information fallback when value is null', () => {
    render(
      <TestWrapper>
        <PatientIdDisplay value={null} />
      </TestWrapper>
    )

    expect(screen.getByText(EMPTY_VALUE_DISPLAY)).toBeInTheDocument()
  })

  it('should render the missing information fallback when value is undefined', () => {
    render(
      <TestWrapper>
        <PatientIdDisplay value={undefined} />
      </TestWrapper>
    )

    expect(screen.getByText(EMPTY_VALUE_DISPLAY)).toBeInTheDocument()
  })
})

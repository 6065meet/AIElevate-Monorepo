import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NoDataAvailable } from '../components/ui/Charts/NoDataAvailable'

describe('NoDataAvailable', () => {
  it('should render no-data text with centered chart placeholder layout', () => {
    render(
      <NoDataAvailable
        t={(key: string) =>
          key === 'common.labels.noChartDataAvailable'
            ? 'No data available for chart'
            : key
        }
      />
    )

    const container = screen.getByTestId('no-data-available')

    expect(container).toHaveTextContent('No data available for chart')
    expect(container).toHaveClass('w-full')
    expect(container).toHaveClass('h-full')
    expect(container).toHaveClass('min-h-[18.75rem]')
    expect(container).toHaveClass('items-center')
    expect(container).toHaveClass('justify-center')
  })
})

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DataGridFiltersSkeleton } from './DataGridFiltersSkeleton'

describe('DataGridFiltersSkeleton', () => {
  it('renders a popover-shaped loading toolbar by default', () => {
    const { container } = render(
      <DataGridFiltersSkeleton
        showFilters={true}
        showSearch={true}
        showCustomActions={true}
      />
    )

    const searchSkeleton = Array.from(container.querySelectorAll('.h-9')).find(
      element => element.className.includes('w-[15rem]')
    )
    const filterButtonSkeleton = Array.from(
      container.querySelectorAll('.h-8')
    ).find(element => element.className.includes('w-24'))
    const recordsCountSkeleton = Array.from(
      container.querySelectorAll('.h-5')
    ).find(element => element.className.includes('w-20'))
    const customActionSkeleton = Array.from(
      container.querySelectorAll('.h-9')
    ).find(element => element.className.includes('w-28'))

    expect(searchSkeleton).not.toBeNull()
    expect(filterButtonSkeleton).not.toBeNull()
    expect(recordsCountSkeleton).not.toBeNull()
    expect(customActionSkeleton).not.toBeNull()
    expect(container.querySelector('.w-32')).toBeNull()
    expect(container.querySelector('.w-40')).toBeNull()
    expect(container.querySelector('.w-36')).toBeNull()
    expect(container.querySelector('.w-8')).toBeNull()
  })
})

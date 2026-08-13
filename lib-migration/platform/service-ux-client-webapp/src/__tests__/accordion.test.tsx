import { fireEvent, render, screen } from '@testing-library/react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from '../components/ui/accordion'

describe('Accordion', () => {
  const TestAccordion = () => (
    <Accordion type="single">
      <AccordionItem value="item-1">
        <AccordionTrigger>First Item</AccordionTrigger>
        <AccordionContent>First Item Content</AccordionContent>
      </AccordionItem>
      <AccordionItem value="item-2">
        <AccordionTrigger>Second Item</AccordionTrigger>
        <AccordionContent>Second Item Content</AccordionContent>
      </AccordionItem>
    </Accordion>
  )

  it('renders accordion items correctly', () => {
    render(<TestAccordion />)

    expect(screen.getByText('First Item')).toBeInTheDocument()
    expect(screen.getByText('Second Item')).toBeInTheDocument()
  })

  it('shows content when trigger is clicked', async () => {
    render(<TestAccordion />)

    // Initially content should be hidden
    const trigger = screen.getByText('First Item')
    const contentId = trigger.getAttribute('aria-controls')
    const contentRegion = contentId ? document.getElementById(contentId) : null
    expect(contentRegion).not.toBeNull()
    expect(contentRegion).toHaveAttribute('hidden')

    // Click the trigger
    fireEvent.click(trigger)

    // Content should now be visible
    expect(contentRegion).not.toHaveAttribute('hidden')
  })

  it('applies correct styling classes', () => {
    render(<TestAccordion />)

    // Check AccordionItem styling
    const accordionItem = screen
      .getByRole('button', { name: 'First Item' })
      .closest('[data-state]')?.parentElement?.parentElement
    expect(accordionItem).toHaveClass(
      'rounded-lg bg-neutral-100 dark:bg-neutral-800'
    )

    // Check AccordionTrigger styling
    const trigger = screen.getByRole('button', { name: 'First Item' })
    expect(trigger).toHaveClass(
      'flex w-full items-center justify-between p-4 text-sm font-medium'
    )
  })

  it('rotates chevron icon when accordion is opened', () => {
    render(<TestAccordion />)

    const trigger = screen.getByRole('button', { name: 'First Item' })

    // Initially button should have closed state
    expect(trigger).toHaveAttribute('data-state', 'closed')

    // Click to open
    fireEvent.click(trigger)

    // Button should have open state
    expect(trigger).toHaveAttribute('data-state', 'open')
  })

  it('handles custom className props', () => {
    render(
      <Accordion type="single">
        <AccordionItem value="item-1" className="custom-item">
          <AccordionTrigger className="custom-trigger">
            Test Item
          </AccordionTrigger>
          <AccordionContent className="custom-content">
            Test Content
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    )

    const item = screen
      .getByRole('button', { name: 'Test Item' })
      .closest('[data-state]')?.parentElement?.parentElement
    expect(item).toHaveClass('custom-item')

    const trigger = screen.getByRole('button', { name: 'Test Item' })
    expect(trigger).toHaveClass('custom-trigger')

    // Open the accordion to access content
    fireEvent.click(trigger)

    // The className is applied to the inner div that wraps the content inside AccordionContent
    const contentRegion = screen.getByRole('region')
    const contentWrapper = contentRegion.querySelector('div')
    expect(contentWrapper).toHaveClass('px-4 pb-4 custom-content')
  })
})

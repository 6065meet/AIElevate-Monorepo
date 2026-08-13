import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterContextProvider
} from '@tanstack/react-router'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { EmailDigestDomain } from '@/library-common-resources/validators/domains/EmailDigest'
import ContextStores from '@/src/contexts/ContextStores'
import { EmailDigestReportEntity } from '@/src/entities/EmailDigestReportEntity'
import { EmailDigestReportsStore } from '@/src/stores/EmailDigestReportsStore'
import { createTestContext } from '@/src/test/createTestContext'
import { ReportsTab } from './ReportsTab'

// Keep this seam narrow: these tests cover ReportsTab export actions, while
// DataGrid stays in a loading skeleton until its own async grid lifecycle settles.
vi.mock('@/src/components/ui/DataGrid', () => ({
  DataGrid: ({ customActions }: { customActions?: React.ReactNode }) => (
    <div data-testid="data-grid-mock">{customActions}</div>
  )
}))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const SCHEDULER_ID = 'sched-reports-tab-test'
const MAX = EmailDigestReportsStore.MAX_BULK_SELECTION

function makeEntity(id: string): EmailDigestReportEntity {
  return new EmailDigestReportEntity(
    EmailDigestDomain.validators.EmailDigestReportsSchema.parse({
      id,
      scheduler_id: SCHEDULER_ID,
      description: `Report ${id}`,
      access_token: `${id}-token`,
      generated_at: '2026-03-27T07:30:10.587Z',
      image_size: 1000,
      image_width: 800,
      image_height: 600,
      recipients_sent_to: ['user@example.com']
    })
  )
}

function makeEntities(count: number): EmailDigestReportEntity[] {
  return Array.from({ length: count }, (_, i) => makeEntity(`r-${i + 1}`))
}

function createReportsRouter() {
  const rootRoute = createRootRoute()
  const reportsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/email-digest/$schedulerId/edit/reports'
  })

  return createRouter({
    routeTree: rootRoute.addChildren([reportsRoute]),
    history: createMemoryHistory({
      initialEntries: [`/email-digest/${SCHEDULER_ID}/edit/reports`]
    })
  })
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------
describe('ReportsTab', () => {
  const testContext = createTestContext()

  beforeEach(() => {
    testContext.restoreAll()
  })

  async function setup() {
    const stores = testContext.createStores()
    const environment = stores.rootStore.environment
    const router = createReportsRouter()
    await router.load()
    const reportsStore = stores.emailDigestStore.getReportsStore(SCHEDULER_ID)

    const bulkExportSpy = environment.spies.restService
      .spyFor('postBulkPdfDownload')
      .mockResolvedValue(new Blob(['zip'], { type: 'application/zip' }))
    const pdfExportSpy = environment.spies.restService
      .spyFor('postPdfExport')
      .mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }))

    render(
      <ContextStores.Provider value={stores.rootStore}>
        <QueryClientProvider client={environment.queryClient}>
          <RouterContextProvider router={router}>
            <ReportsTab schedulerId={SCHEDULER_ID} />
          </RouterContextProvider>
        </QueryClientProvider>
      </ContextStores.Provider>
    )

    return { reportsStore, bulkExportSpy, pdfExportSpy, environment }
  }

  // -------------------------------------------------------------------------
  // Button visibility: nothing selected → no button, no count
  // -------------------------------------------------------------------------
  it('export button and count label are not shown when nothing is selected', async () => {
    await setup()

    expect(
      screen.queryByRole('button', { name: /export reports/i })
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/selected/i)).not.toBeInTheDocument()
  })

  // -------------------------------------------------------------------------
  // Button visibility: selection exists → button + count appear
  // -------------------------------------------------------------------------
  it('export button and count label appear once a selection is made', async () => {
    const { reportsStore } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(3))
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).toBeInTheDocument()
    })
    expect(screen.getByText(/3 of 10 selected/i)).toBeInTheDocument()
  })

  // -------------------------------------------------------------------------
  // Count label: format is "X of 10 selected"
  // -------------------------------------------------------------------------
  it('count label shows "X of MAX selected" format', async () => {
    const { reportsStore } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(5))
    })

    await waitFor(() => {
      expect(screen.getByText(/5 of 10 selected/i)).toBeInTheDocument()
    })
  })

  // -------------------------------------------------------------------------
  // Export button enabled within limit
  // -------------------------------------------------------------------------
  it('export button is enabled when selection is within the limit', async () => {
    const { reportsStore } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(MAX))
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).not.toBeDisabled()
    })
  })

  // -------------------------------------------------------------------------
  // Over-limit: count label turns destructive, button still renders
  // -------------------------------------------------------------------------
  it('count label has error styling when selection exceeds MAX_BULK_SELECTION', async () => {
    const { reportsStore } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(MAX + 1))
    })

    await waitFor(() => {
      const label = screen.getByTestId(
        'email-digest-drawer--report-selected-count-label'
      )
      expect(label).toHaveClass('text-token-error-text')
    })
  })

  it('export button remains visible when selection exceeds MAX_BULK_SELECTION', async () => {
    const { reportsStore } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(MAX + 1))
    })

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).toBeInTheDocument()
    })
  })

  // -------------------------------------------------------------------------
  // Over-limit: clicking export shows error toast (does not call API)
  // -------------------------------------------------------------------------
  it('does not call any export API when over the limit', async () => {
    const user = userEvent.setup()
    const { reportsStore, bulkExportSpy } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(MAX + 1))
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: /export reports/i }))

    expect(bulkExportSpy).not.toHaveBeenCalled()
  })

  // -------------------------------------------------------------------------
  // Count label disappears when selection is cleared
  // -------------------------------------------------------------------------
  it('count label and button disappear when selection is cleared', async () => {
    const { reportsStore } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(2))
    })
    await waitFor(() => {
      expect(screen.getByText(/2 of 10 selected/i)).toBeInTheDocument()
    })

    act(() => {
      reportsStore.setSelectedRows([])
    })
    await waitFor(() => {
      expect(screen.queryByText(/selected/i)).not.toBeInTheDocument()
      expect(
        screen.queryByRole('button', { name: /export reports/i })
      ).not.toBeInTheDocument()
    })
  })

  // -------------------------------------------------------------------------
  // Single-record export: delegates to the PDF export endpoint
  // -------------------------------------------------------------------------
  it('calls exportPage (single PDF endpoint) when exactly one report is selected', async () => {
    const user = userEvent.setup()
    const { reportsStore, pdfExportSpy } = await setup()

    const entity = makeEntity('r-single')
    act(() => {
      reportsStore.setSelectedRows([entity])
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).not.toBeDisabled()
    })

    await user.click(screen.getByRole('button', { name: /export reports/i }))

    await waitFor(() => {
      expect(pdfExportSpy).toHaveBeenCalledOnce()
      expect(pdfExportSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          url: expect.stringContaining(entity.id)
        }),
        expect.anything()
      )
    })
  })

  it('does not call postBulkPdfDownload when exactly one report is selected', async () => {
    const user = userEvent.setup()
    const { reportsStore, bulkExportSpy, pdfExportSpy } = await setup()

    act(() => {
      reportsStore.setSelectedRows([makeEntity('r-single')])
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).not.toBeDisabled()
    })

    await user.click(screen.getByRole('button', { name: /export reports/i }))

    await waitFor(() => {
      expect(pdfExportSpy).toHaveBeenCalledOnce()
    })
    expect(bulkExportSpy).not.toHaveBeenCalled()
  })

  // -------------------------------------------------------------------------
  // Multi-record export: calls postBulkPdfDownload
  // -------------------------------------------------------------------------
  it('calls postBulkPdfDownload with all selected URLs when multiple reports are selected', async () => {
    const user = userEvent.setup()
    const { reportsStore, bulkExportSpy, pdfExportSpy } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(3))
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).not.toBeDisabled()
    })

    await user.click(screen.getByRole('button', { name: /export reports/i }))

    await waitFor(() => {
      expect(bulkExportSpy).toHaveBeenCalledOnce()
      const [urls] = bulkExportSpy.mock.calls[0]
      expect(urls).toHaveLength(3)
    })
    expect(pdfExportSpy).not.toHaveBeenCalled()
  })

  it('clears selection after a successful bulk export', async () => {
    const user = userEvent.setup()
    const { reportsStore } = await setup()

    act(() => {
      reportsStore.setSelectedRows(makeEntities(2))
    })
    await waitFor(() => {
      expect(reportsStore.hasSelectedRows).toBe(true)
    })

    await user.click(screen.getByRole('button', { name: /export reports/i }))

    await waitFor(() => {
      expect(reportsStore.hasSelectedRows).toBe(false)
    })
  })

  it('keeps selection when bulk export fails', async () => {
    const user = userEvent.setup()
    const { reportsStore, environment } = await setup()

    environment.spies.restService
      .spyFor('postBulkPdfDownload')
      .mockRejectedValue(new Error('network error'))

    act(() => {
      reportsStore.setSelectedRows(makeEntities(2))
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).not.toBeDisabled()
    })

    await user.click(screen.getByRole('button', { name: /export reports/i }))

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).not.toBeDisabled()
    })
    expect(reportsStore.hasSelectedRows).toBe(true)
  })

  // -------------------------------------------------------------------------
  // Button stays disabled during export
  // -------------------------------------------------------------------------
  it('export button is disabled while a bulk export is in progress', async () => {
    const user = userEvent.setup()
    const { reportsStore, environment } = await setup()

    // Never resolves during this test — simulates in-flight request
    environment.spies.restService
      .spyFor('postBulkPdfDownload')
      .mockReturnValue(new Promise(() => {}))

    act(() => {
      reportsStore.setSelectedRows(makeEntities(2))
    })
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /export reports/i })
      ).not.toBeDisabled()
    })

    await user.click(screen.getByRole('button', { name: /export reports/i }))

    expect(
      screen.getByRole('button', { name: /export reports/i })
    ).toBeDisabled()
  })
})

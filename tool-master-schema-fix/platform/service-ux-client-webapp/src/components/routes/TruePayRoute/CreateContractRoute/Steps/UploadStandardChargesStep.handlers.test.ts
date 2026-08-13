import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestContext } from '@/src/test/createTestContext'
import { handleDownloadTemplate } from './UploadStandardChargesStep.handlers'

const testContext = createTestContext()
const TRANS_BASE =
  'routes.truePay.createContract.toast.downloadTemplate' as const

beforeEach(() => {
  testContext.restoreAll()
})

const flushMicrotasks = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
}

function injectToastSpy(): ReturnType<typeof vi.fn> {
  const toastSpy = vi
    .fn()
    .mockReturnValue({ id: 'test', dismiss: vi.fn(), update: vi.fn() })
  const environment = testContext.createEnvironment()
  environment.toastFunctions = {
    toast: toastSpy,
    dismiss: vi.fn(),
    toasts: []
  }
  return toastSpy
}

describe('UploadStandardChargesStep.handlers handleDownloadTemplate', () => {
  it('shows success toast after the CSV template downloads successfully', async () => {
    const toastSpy = injectToastSpy()
    const { contractsCreateStore } = testContext.createStores()

    vi.spyOn(
      contractsCreateStore,
      'downloadContractTemplate'
    ).mockResolvedValue({
      status: 'success',
      fileName: 'contract_template_2026-05-21.csv'
    })

    handleDownloadTemplate(contractsCreateStore)()

    await flushMicrotasks()

    expect(toastSpy).toHaveBeenCalledWith({
      title: contractsCreateStore.t(`${TRANS_BASE}.success.title`),
      description: contractsCreateStore.t(`${TRANS_BASE}.success.description`),
      variant: 'success'
    })
  })

  it('shows destructive toast after the CSV template download fails', async () => {
    const toastSpy = injectToastSpy()
    const { contractsCreateStore } = testContext.createStores()

    vi.spyOn(
      contractsCreateStore,
      'downloadContractTemplate'
    ).mockResolvedValue({
      status: 'error',
      message: 'Network unavailable'
    })

    handleDownloadTemplate(contractsCreateStore)()

    await flushMicrotasks()

    expect(toastSpy).toHaveBeenCalledWith({
      title: contractsCreateStore.t(`${TRANS_BASE}.error.title`),
      description: contractsCreateStore.t(`${TRANS_BASE}.error.description`),
      variant: 'destructive'
    })
  })

  it('does not trigger another download while one is already in progress', () => {
    const toastSpy = injectToastSpy()
    const { contractsCreateStore } = testContext.createStores()
    const downloadContractTemplateSpy = vi.spyOn(
      contractsCreateStore,
      'downloadContractTemplate'
    )

    contractsCreateStore.setIsDownloadingCSVTemplate(true)

    handleDownloadTemplate(contractsCreateStore)()

    expect(downloadContractTemplateSpy).not.toHaveBeenCalled()
    expect(toastSpy).not.toHaveBeenCalled()
  })
})

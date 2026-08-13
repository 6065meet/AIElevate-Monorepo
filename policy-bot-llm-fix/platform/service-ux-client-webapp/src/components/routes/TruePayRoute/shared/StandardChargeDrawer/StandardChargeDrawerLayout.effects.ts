import { useEffect, useRef, useState } from 'react'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { ShowConfirmFn } from '@/src/types/dialog'
import { handleClose } from './StandardChargeDrawerLayout.handlers'

/**
 * Hook to set up the drawer's onRequestClose handler
 */
export function useDrawerCloseHandler(
  drawerStore: DrawerStore<ContractChargeEntity> | null,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null,
  showConfirm: ShowConfirmFn
) {
  useEffect(() => {
    if (!drawerStore) return

    drawerStore.setOnRequestClose(() =>
      handleClose(chargesStore, drawerStore, showConfirm)
    )

    return () => {
      drawerStore.setOnRequestClose(undefined)
    }
  }, [drawerStore, chargesStore, showConfirm])
}

/**
 * Hook to clear local state when drawer closes
 */
export function useDrawerStateCleanup(
  isOpen: boolean,
  setError: (error: string | null) => void
) {
  useEffect(() => {
    if (!isOpen) {
      setError(null)
    }
  }, [isOpen, setError])
}

/**
 * Hook to exit edit mode when navigating to a different charge
 */
export function useChargeNavigationCleanup(
  chargesStore: ContractChargesStore | AllStandardChargesStore | null,
  standardChargeId: string | undefined
) {
  const prevStandardChargeIdRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    const prevChargeId = prevStandardChargeIdRef.current
    const currentChargeId = standardChargeId

    if (prevChargeId && currentChargeId && prevChargeId !== currentChargeId) {
      if (chargesStore?.isEditMode) {
        chargesStore.exitEditMode()
      }
    }

    prevStandardChargeIdRef.current = currentChargeId
  }, [chargesStore, standardChargeId])
}

/**
 * Hook to automatically enter create mode when on the "new" route
 * This handles browser refresh on the create route and ensures the payer ID is preserved
 */
export function useAutoEnterCreateMode(
  matches: Array<{ pathname: string }>,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null,
  isContractContext: boolean,
  contractId: string | undefined
) {
  // Get the contract's payer ID if available (only for ContractChargesStore)
  let payerId: string | undefined
  let isLoadingContractDetails = false

  if (contractId && chargesStore instanceof ContractChargesStore) {
    // Access the contracts store through the rootStore
    const contractDetailsStore =
      chargesStore.stores.contractsStore.getDetailsStore(contractId)

    // Get payer ID from contract details if available
    const contractDetails = contractDetailsStore.contractDetails
    payerId = contractDetails?.payer_id || undefined
    isLoadingContractDetails = contractDetailsStore.isLoadingContractDetails
  }

  useEffect(() => {
    if (!isContractContext || !chargesStore) {
      return
    }

    const newRouteSuffix = ROUTES.TRUE_PAY_NEW_STANDARD_CHARGE.split('/')
      .slice(-2)
      .join('/')

    const isNewRoute = matches.some(match =>
      match.pathname.endsWith(`/${newRouteSuffix}`)
    )

    if (!isNewRoute) {
      return
    }

    // Don't proceed if contract details are still loading
    if (isLoadingContractDetails) {
      return
    }

    // Enter create mode with payer ID if not already in edit/create mode
    if (!chargesStore.isCreateMode && !chargesStore.isEditMode) {
      chargesStore.enterCreateMode(payerId)
    } else if (chargesStore.isCreateMode && payerId) {
      // If already in create mode, update payer ID if we have it and it's not already set
      const currentPayerId = chargesStore.editFormData?.payerId
      if (!currentPayerId) {
        // Update both form data and original data so the payer ID doesn't appear as a change
        chargesStore.editFormStore.setInitialFormFieldValue('payerId', payerId)
      }
    }
  }, [
    matches,
    chargesStore,
    isContractContext,
    contractId,
    payerId,
    isLoadingContractDetails
  ])
}

/**
 * Hook to automatically enter duplicate mode when on the "duplicate" route
 * This handles the duplicate route and pre-populates the form with the charge data
 */
export function useAutoEnterDuplicateMode(
  matches: Array<{ pathname: string }>,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null,
  isContractContext: boolean,
  charge: ContractChargeEntity | null
) {
  const prevChargeRef = useRef<ContractChargeEntity | null>(null)

  useEffect(() => {
    if (!isContractContext || !chargesStore || !charge) {
      return
    }

    const duplicateRouteSuffix = '/duplicate'

    const isDuplicateRoute = matches.some(match =>
      match.pathname.endsWith(duplicateRouteSuffix)
    )

    if (!isDuplicateRoute) {
      return
    }

    // Enter duplicate mode if not already in it and the charge has changed
    // This prevents re-entering duplicate mode on every render
    if (
      !chargesStore.isDuplicateMode &&
      prevChargeRef.current?.id !== charge.id
    ) {
      chargesStore.enterDuplicateMode(charge)
      prevChargeRef.current = charge
    }
  }, [matches, chargesStore, isContractContext, charge])
}

/**
 * Hook to fetch charge data if not already in store (e.g., after page refresh)
 */
export function useChargeFetcher(
  standardChargeId: string | undefined,
  contractId: string | undefined,
  drawerStore: DrawerStore<ContractChargeEntity>,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null,
  isCreateMode: boolean,
  isContractContext: boolean,
  pathname: string
) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isCreateMode) {
      return
    }

    const abortController = new AbortController()

    const fetchCharge = async () => {
      // Guard: Only fetch if we have the necessary IDs
      if (!standardChargeId || (isContractContext && !contractId)) {
        return
      }

      // Don't fetch if drawer is closing or already closed
      if (!drawerStore.isOpen || drawerStore.isClosing) {
        return
      }

      // Check if data already exists and matches the current standardChargeId
      if (drawerStore.data && drawerStore.data.id === standardChargeId) {
        return
      }

      // If data is null but drawer is open, only fetch if we're actually on a drawer route
      if (drawerStore.data === null) {
        const isOnDrawerRoute = pathname.includes(
          `/standard-charges/${standardChargeId}`
        )
        if (!isOnDrawerRoute) {
          return
        }

        if (!chargesStore) {
          setError('Charges store not available')
          return
        }

        setIsLoading(true)
        setError(null)

        try {
          await chargesStore.init()

          if (abortController.signal.aborted) {
            return
          }

          const pageSize = chargesStore.cacheBlockSize || 100
          const result = await chargesStore.fetchRows(0, pageSize)

          if (abortController.signal.aborted) {
            return
          }

          const charge = result.rows.find(row => row.id === standardChargeId)

          if (charge) {
            drawerStore.setData(charge)
          } else {
            setError('Charge not found in the current page')
          }
        } catch (err: unknown) {
          if (abortController.signal.aborted) {
            return
          }

          const error = err as Error
          setError(error.message || 'Failed to load charge')
        } finally {
          setIsLoading(false)
        }

        return
      }
    }

    void fetchCharge()

    return () => {
      abortController.abort()
    }
  }, [
    standardChargeId,
    contractId,
    drawerStore,
    isCreateMode,
    pathname,
    chargesStore,
    isContractContext
  ])

  return { isLoading, error, setError }
}

import { useEffect, useRef, useState } from 'react'
import { NewContractProvisionEntity } from '@/src/entities/NewContractProvisionEntity'
import { useStores } from '@/src/hooks/useStores'
import { useContractProvisionsDrawer } from '@/src/routes/true-pay/contract-details/$contractId/contract-provisions/route.lazy'

/**
 * Hook to manage provision entity state and loading
 */
export function useProvisionEntity(
  contractId: string,
  provisionId: string | undefined,
  payerId: string,
  onClose: () => void
) {
  const { rootStore, contractsStore } = useStores()
  const drawerStore = useContractProvisionsDrawer()
  const provisionsStore = contractsStore.getProvisionsStore(contractId)
  const isMountedRef = useRef(true)

  const [provisionEntity] = useState(
    () => new NewContractProvisionEntity(contractId, payerId)
  )
  const isEditMode = !!provisionId

  // Load existing provision for edit mode
  useEffect(() => {
    if (!provisionId) return

    // Ensure mounted flag is set (handles React StrictMode double-mount)
    isMountedRef.current = true

    const loadProvision = async () => {
      try {
        await provisionsStore.loadProvisionForEdit(
          provisionId,
          provisionEntity,
          drawerStore
        )
      } catch (error) {
        rootStore.logger.error('Failed to load provision:', error)
        if (isMountedRef.current) {
          // Close drawer on error
          onClose()
        }
      }
    }

    void loadProvision()
  }, [
    provisionId,
    drawerStore,
    provisionsStore,
    provisionEntity,
    rootStore,
    onClose
  ])

  // Reset entity when component mounts to ensure clean state (create mode only)
  useEffect(() => {
    if (!isEditMode) {
      provisionEntity.reset()
    }
  }, [provisionEntity, isEditMode])

  // Cleanup on unmount: prevent state updates after unmount
  useEffect(() => {
    return () => {
      isMountedRef.current = false
      // Don't reset loadedProvisionIdRef here - it needs to persist across StrictMode cycles
      // It will naturally reset when provisionId changes
    }
  }, [])

  // Update entity's payerId when contract details load to handle race condition
  useEffect(() => {
    if (payerId && provisionEntity.payerId !== payerId) {
      provisionEntity.setPayerId(payerId)
    }
  }, [payerId, provisionEntity])

  return {
    provisionEntity,
    provisionLoader: provisionsStore.provisionLoader,
    isEditMode,
    isMountedRef
  }
}

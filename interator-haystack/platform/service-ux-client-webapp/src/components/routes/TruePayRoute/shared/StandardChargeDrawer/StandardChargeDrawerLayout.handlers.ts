import type { NavigateOptions } from '@tanstack/react-router'
import { action } from 'mobx'
import type React from 'react'
import { Schemas } from '@/library-common-resources/schemas'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import type { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { Toast } from '@/src/hooks/useToast'
import type { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { ShowConfirmFn } from '@/src/types/dialog'
import { promptForUnsavedChanges } from './StandardChargeDrawerLayout.utils'

/**
 * Handler for tab change in the drawer
 */
export const handleTabChange = action(
  (
    drawerTabs: Array<{ id: string; route: string }>,
    navigate: (options: NavigateOptions) => void,
    contractId: string | undefined,
    standardChargeId: string | undefined
  ) =>
    (key: React.Key) => {
      const selectedTabConfig = drawerTabs.find(tab => tab.id === key)
      if (selectedTabConfig && standardChargeId) {
        // Build params object conditionally based on what's available
        const params: Record<string, string> = { standardChargeId }
        if (contractId) {
          params.contractId = contractId
        }

        navigate({
          to: selectedTabConfig.route as NavigateOptions['to'],
          params
        })
      }
    }
)

/**
 * Validates and safely casts an enum value.
 * Returns undefined if the value is empty or invalid.
 *
 * This function performs a runtime check that the value exists in validValues
 * before casting. The type assertion is safe because we verify the value is
 * in the array before returning it.
 */
function validateEnumValue<T extends string>(
  value: string,
  validValues: readonly T[]
): T | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  // Safe cast: we've verified trimmed exists in validValues array
  return validValues.includes(trimmed as T) ? (trimmed as T) : undefined
}

/**
 * Handler for entering edit mode
 */
export const handleEditClick = action(
  (
    charge: ContractChargeEntity | null | undefined,
    chargesStore: ContractChargesStore | AllStandardChargesStore | null
  ) => {
    if (!chargesStore || !charge) return

    chargesStore.enterEditMode(charge)
  }
)

/**
 * Handler for canceling edit mode
 * In edit mode: exits edit mode and returns to summary view
 * In create mode: dismisses the drawer entirely
 */
export const handleCancelEdit = action(
  async (
    chargesStore: ContractChargesStore | AllStandardChargesStore | null,
    drawerStore: DrawerStore<ContractChargeEntity>,
    showConfirm?: ShowConfirmFn
  ): Promise<void> => {
    if (!chargesStore) return

    const isCreateMode = chargesStore.isCreateMode

    // Prompt for unsaved changes if needed
    if (showConfirm) {
      const shouldProceed = await promptForUnsavedChanges(
        chargesStore,
        showConfirm,
        true // Use "Back" label for cancel button
      )
      if (!shouldProceed) return
    }

    // Exit edit mode
    chargesStore.exitEditMode()

    // In create mode, also close the drawer
    if (isCreateMode && drawerStore.closeRoute) {
      drawerStore.setData(null)
      drawerStore.navigate({ to: drawerStore.closeRoute })
    }
  }
)

/**
 * Handler for saving charge edits or creating a new charge
 * @param chargesStore - The charges store containing form data and state
 * @param toast - Toast notification function
 */
export const handleSaveEdit = action(
  async (
    chargesStore: ContractChargesStore | AllStandardChargesStore | null,
    toast: (options: Toast) => void
  ): Promise<void> => {
    if (!chargesStore) return

    const formData = chargesStore.editFormData
    if (!formData) return

    const isCreateMode = chargesStore.isCreateMode

    // Validate the form before attempting to save
    const isValid = chargesStore.editFormStore.validateForm()
    if (!isValid) {
      // Focus the first invalid field - inline validation provides user feedback
      setTimeout(() => {
        chargesStore.editFormStore.focusFirstInvalidField()
      }, 0)
      return
    }

    chargesStore.setSaving(true)

    try {
      // Helper function to safely parse numeric values
      const parseNumericValue = (value: string): number | undefined => {
        const trimmed = value.trim()
        if (!trimmed) return undefined
        const parsed = Number(trimmed)
        return Number.isNaN(parsed) ? undefined : parsed
      }

      // Extract enum schemas for validation
      const chargeSchema = Schemas.validators.contractStandardCharge.shape
      const codeTypeValues = chargeSchema.code_type.options
      const planTypeValues = chargeSchema.plan_type.options
      const methodologyValues = chargeSchema.methodology.options
      const settingValues = chargeSchema.setting.options

      // Extract drug type values from the union of literals in the schema
      // Schema: z.union([z.literal('GR'), z.literal('ML'), z.literal('ME'), z.literal('UN'), z.literal('F2'), z.literal('GM'), z.literal('EA'), z.literal(null)]).optional()
      // Note: drug_type_of_measurement is defined as a union of literals wrapped in .optional() (not z.enum),
      // so we unwrap the optional, then extract the literal values from the union's options, filtering out null
      const drugTypeSchema = chargeSchema.drug_type_of_measurement.unwrap()
      const drugTypeValues = drugTypeSchema.options
        .map((option: { value?: unknown }) => option.value)
        .filter(
          (value: unknown): value is string =>
            value !== null && typeof value === 'string'
        ) as readonly string[]

      // Validate enum fields
      const validatedCodeType = validateEnumValue(
        formData.codeType,
        codeTypeValues
      )
      const validatedPlanType = validateEnumValue(formData.plan, planTypeValues)
      const validatedMethodology = validateEnumValue(
        formData.methodology,
        methodologyValues
      )
      const validatedSetting = validateEnumValue(
        formData.setting,
        settingValues
      )
      // Infer the drug type from the schema to ensure type safety without hardcoding
      const validatedDrugType = validateEnumValue(
        formData.drugTypeOfMeasurement,
        drugTypeValues
      ) as
        | NonNullable<
            Schemas.ContractStandardCharge['drug_type_of_measurement']
          >
        | undefined

      // Check for validation errors on required enum fields
      if (!validatedCodeType) {
        toast({
          title: chargesStore.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveError'
          ),
          description: chargesStore.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.invalidCodeType'
          ),
          variant: 'destructive'
        })
        return
      }

      // Convert form data to partial TruePay entity for API call
      const updatedCharge: Partial<ContractDomain.ContractStandardCharge> = {
        code_type: validatedCodeType,
        code: formData.code,
        payer_id: formData.payerId || undefined,
        description: formData.description,
        standard_charge_dollar: parseNumericValue(formData.contractedRate),
        plan_type: validatedPlanType,
        methodology: validatedMethodology,
        standard_charge_algorithm:
          formData.standardChargeAlgorithm || undefined,
        setting: validatedSetting,
        minimum_charge: parseNumericValue(formData.minimumCharge),
        maximum_charge: parseNumericValue(formData.maximumCharge),
        estimated_amount: parseNumericValue(formData.estimatedAmount),
        discounted_cash: parseNumericValue(formData.discountedCash),
        gross_charge: parseNumericValue(formData.grossCharge),
        drug_unit_of_measurement: formData.drugUnitOfMeasurement || undefined,
        drug_type_of_measurement: validatedDrugType,
        additional_generic_notes: formData.additionalGenericNotes || undefined,
        additional_payer_notes: formData.additionalPayerNotes || undefined
      }

      // TODO: Implement API call to update/create charge
      // When implemented, the flow should be:
      // 1. Make API call with updatedCharge (POST for create, PUT/PATCH for update)
      // 2. On success: show success toast, exit edit mode, refresh data
      // 3. On error: throw to be caught by catch block below
      if (isCreateMode) {
        console.log('Creating new charge (API not implemented):', updatedCharge)
      } else {
        console.log('Updating charge (API not implemented):', updatedCharge)
      }

      // Temporary: Show a warning that save is not implemented yet
      toast({
        title: 'Save Not Implemented',
        description:
          'The save functionality is under development. Changes will not be persisted.',
        variant: 'destructive'
      })

      // TODO: Uncomment after API is implemented:
      // toast({
      //   title: chargesStore.t(
      //     'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveSuccess'
      //   ),
      //   description: chargesStore.t(
      //     'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.changesSaved'
      //   ),
      //   variant: 'default'
      // })
      // chargesStore.exitEditMode()
      // await refetchCharge()
    } catch (error) {
      console.error('Failed to save charge:', error)
      toast({
        title: chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveError'
        ),
        description: chargesStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveFailed'
        ),
        variant: 'destructive'
      })
    } finally {
      chargesStore.setSaving(false)
    }
  }
)

/**
 * Handler for closing the drawer (resets edit/create mode)
 */
export const handleClose = action(
  async (
    chargesStore: ContractChargesStore | AllStandardChargesStore | null,
    drawerStore: DrawerStore<ContractChargeEntity>,
    showConfirm?: ShowConfirmFn
  ): Promise<void> => {
    // Prompt for unsaved changes if needed
    if (chargesStore && showConfirm) {
      const shouldProceed = await promptForUnsavedChanges(
        chargesStore,
        showConfirm
      )
      if (!shouldProceed) return

      // Exit edit mode after user confirms
      chargesStore.exitEditMode()
    } else if (chargesStore?.isEditMode || chargesStore?.isCreateMode) {
      // No dialog needed, just exit edit mode
      chargesStore.exitEditMode()
    }

    // Clear drawer data before navigation to prevent race condition
    drawerStore.setData(null)

    // Navigate to close route
    if (drawerStore.closeRoute) {
      drawerStore.navigate({ to: drawerStore.closeRoute })
    }
  }
)

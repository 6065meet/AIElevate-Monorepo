import type { NavigateOptions } from '@tanstack/react-router'
import { action } from 'mobx'
import type React from 'react'
import { Schemas } from '@/library-common-resources/schemas'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import type { Toast } from '@/src/hooks/useToast'
import { ROUTES } from '@/src/routes/config/routeConstants'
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
 * Compares two form data objects for equality across all fields.
 * Returns true if all fields are identical, false otherwise.
 *
 * @param formData1 - First form data object to compare
 * @param formData2 - Second form data object to compare
 * @returns true if all fields match, false otherwise
 */
function isFormDataEqual(
  formData1: {
    codeType: string
    code: string
    payerId: string
    description: string
    contractedRate: string
    plan: string
    methodology: string
    standardChargeAlgorithm: string
    setting: string
    minimumCharge: string
    maximumCharge: string
    estimatedAmount: string
    discountedCash: string
    grossCharge: string
    drugUnitOfMeasurement: string
    drugTypeOfMeasurement: string
    additionalGenericNotes: string
    additionalPayerNotes: string
  },
  formData2: {
    codeType: string
    code: string
    payerId: string
    description: string
    contractedRate: string
    plan: string
    methodology: string
    standardChargeAlgorithm: string
    setting: string
    minimumCharge: string
    maximumCharge: string
    estimatedAmount: string
    discountedCash: string
    grossCharge: string
    drugUnitOfMeasurement: string
    drugTypeOfMeasurement: string
    additionalGenericNotes: string
    additionalPayerNotes: string
  }
): boolean {
  return (
    formData1.codeType === formData2.codeType &&
    formData1.code === formData2.code &&
    formData1.payerId === formData2.payerId &&
    formData1.description === formData2.description &&
    formData1.contractedRate === formData2.contractedRate &&
    formData1.plan === formData2.plan &&
    formData1.methodology === formData2.methodology &&
    formData1.standardChargeAlgorithm === formData2.standardChargeAlgorithm &&
    formData1.setting === formData2.setting &&
    formData1.minimumCharge === formData2.minimumCharge &&
    formData1.maximumCharge === formData2.maximumCharge &&
    formData1.estimatedAmount === formData2.estimatedAmount &&
    formData1.discountedCash === formData2.discountedCash &&
    formData1.grossCharge === formData2.grossCharge &&
    formData1.drugUnitOfMeasurement === formData2.drugUnitOfMeasurement &&
    formData1.drugTypeOfMeasurement === formData2.drugTypeOfMeasurement &&
    formData1.additionalGenericNotes === formData2.additionalGenericNotes &&
    formData1.additionalPayerNotes === formData2.additionalPayerNotes
  )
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
 * Handler for entering duplicate mode
 */
export const handleDuplicateClick = action(
  (
    charge: ContractChargeEntity | null | undefined,
    chargesStore: ContractChargesStore | AllStandardChargesStore | null
  ) => {
    if (!chargesStore || !charge) return

    chargesStore.enterDuplicateMode(charge)
  }
)

/**
 * Handler for canceling edit mode
 * In edit mode: exits edit mode and returns to summary view
 * In create mode: dismisses the drawer entirely
 * In duplicate mode: always returns to the original charge's summary view (keeps drawer open)
 */
export const handleCancelEdit = action(
  async (
    chargesStore: ContractChargesStore | AllStandardChargesStore | null,
    drawerStore: DrawerStore<ContractChargeEntity>,
    showConfirm?: ShowConfirmFn
  ): Promise<void> => {
    if (!chargesStore) return

    const isCreateMode = chargesStore.isCreateMode
    const isDuplicateMode = chargesStore.isDuplicateMode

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

    // Handle duplicate mode: always navigate back to the original charge's summary view
    // This keeps the drawer open and shows the charge that was being duplicated
    if (isDuplicateMode) {
      const originalCharge = drawerStore.data
      if (originalCharge?.id) {
        // Navigate back to the original charge's summary view
        const contractId = chargesStore.contractId ?? originalCharge.contractId
        if (contractId) {
          drawerStore.navigate({
            to: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
            params: { contractId, standardChargeId: originalCharge.id }
          })
          return
        }
      }
      // If no original charge data or contractId, fall through to close drawer
    }

    // In create mode (or duplicate mode without original charge), close the drawer
    if (isCreateMode && drawerStore.closeRoute) {
      drawerStore.setData(null)
      drawerStore.navigate({ to: drawerStore.closeRoute })
    }
  }
)

/**
 * Handler for saving charge edits, creating a new charge, or duplicating an existing charge
 * @param chargesStore - The charges store containing form data and state
 * @param drawerStore - The drawer store for updating drawer data after save
 * @param toast - Toast notification function
 */
export const handleSaveEdit = action(
  async (
    chargesStore: ContractChargesStore | AllStandardChargesStore | null,
    drawerStore: DrawerStore<ContractChargeEntity>,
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

    // In duplicate mode, check if the form data is identical to the original
    if (chargesStore.isDuplicateMode) {
      const originalFormData = chargesStore.editFormStore.originalFormData
      if (originalFormData) {
        // Compare all fields to check if anything has changed
        const isIdentical = isFormDataEqual(formData, originalFormData)

        if (isIdentical) {
          chargesStore.setSaving(false)
          toast({
            title: chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateError'
            ),
            description: chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateErrorDescription'
            ),
            variant: 'destructive'
          })
          return
        }
      }
    }

    chargesStore.setSaving(true)

    try {
      // Helper function to safely parse numeric values
      // Returns undefined for empty strings or invalid numbers
      // Per CMS requirements, all monetary fields must be > 0 (exclusiveMinimum: 0 in schema)
      // Zero is not a valid business value for standard charges - returns the parsed value
      // and lets schema validation handle any zero values with proper error messages
      const parseNumericValue = (value: string): number | undefined => {
        const trimmed = value.trim()
        if (!trimmed) return undefined
        const parsed = Number(trimmed)
        if (Number.isNaN(parsed)) return undefined
        // Return the parsed value (including zero) - let schema validation handle invalid values
        // This ensures users get proper error feedback rather than silent omission
        return parsed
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

      // Make API call to create or update charge
      if (isCreateMode || chargesStore.isDuplicateMode) {
        // Create new charge (POST) - for both create and duplicate modes
        // Get contract ID from store, or from drawer data in duplicate mode
        let contractId = chargesStore.contractId

        // In duplicate mode, if store doesn't have contractId (e.g., AllStandardChargesStore),
        // get it from the drawer's current charge data
        if (!contractId && chargesStore.isDuplicateMode && drawerStore.data) {
          contractId = drawerStore.data.contractId
        }

        if (!contractId) {
          chargesStore.setSaving(false)
          toast({
            title: chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveError'
            ),
            description:
              'Unable to create charge: contract identifier is missing. Please return to the contract and try again.',
            variant: 'destructive'
          })
          return
        }

        // Add required contract_id for creation
        const createData: ContractDomain.ContractStandardChargePostRequest = {
          ...updatedCharge,
          contract_id: contractId
        } as ContractDomain.ContractStandardChargePostRequest

        await chargesStore.environment.contractsRestService.createStandardCharge(
          createData
        )

        // Show appropriate success message based on mode
        const successTitle = chargesStore.isDuplicateMode
          ? chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateSuccess'
            )
          : chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.createSuccess'
            )

        const successDescription = chargesStore.isDuplicateMode
          ? chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateDescription'
            )
          : chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.createDescription'
            )

        toast({
          title: successTitle,
          description: successDescription,
          variant: 'success'
        })
      } else {
        // Update existing charge (PATCH/PUT)
        // Get the charge ID from the drawer's current data
        const chargeId = drawerStore.data?.id

        if (!chargeId) {
          chargesStore.setSaving(false)
          toast({
            title: chargesStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveError'
            ),
            description:
              'Unable to update charge: charge identifier is missing. Please close and reopen the drawer.',
            variant: 'destructive'
          })
          return
        }

        // Check if the form data is identical to the original in edit mode
        const originalFormData = chargesStore.editFormStore.originalFormData
        if (originalFormData) {
          // Compare all fields to check if anything has changed
          const isIdentical = isFormDataEqual(formData, originalFormData)

          if (isIdentical) {
            chargesStore.setSaving(false)
            toast({
              title: chargesStore.t(
                'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.noChangesError'
              ),
              description: chargesStore.t(
                'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.noChangesErrorDescription'
              ),
              variant: 'destructive'
            })
            return
          }
        }

        // Update the existing charge
        const updateData: ContractDomain.ContractStandardChargePutRequest =
          updatedCharge

        const updatedChargeResponse =
          await chargesStore.environment.contractsRestService.updateStandardCharge(
            chargeId,
            updateData
          )

        // Update the drawer data with the updated charge
        drawerStore.setData(new ContractChargeEntity(updatedChargeResponse))

        toast({
          title: chargesStore.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.updateSuccess'
          ),
          description: chargesStore.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.updateDescription'
          ),
          variant: 'success'
        })
      }

      // Exit edit mode after successful create/update/duplicate
      chargesStore.exitEditMode()

      // Clear the grid cache to force a refresh with the new/updated data
      chargesStore.clearPageCache()

      // In create/duplicate mode, close the drawer to return to the grid view
      // In edit mode, stay on the drawer to show the updated charge
      if (isCreateMode || chargesStore.isDuplicateMode) {
        drawerStore.setData(null)
        if (drawerStore.closeRoute) {
          drawerStore.navigate({ to: drawerStore.closeRoute })
        }
      }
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

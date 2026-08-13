import { action } from 'mobx'
import type React from 'react'
import { Schemas } from '@/library-common-resources/schemas'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { AllStandardChargesStore } from '@/src/stores/AllStandardChargesStore'
import type { ContractChargesStore } from '@/src/stores/ContractChargesStore'
import type { DrawerStore } from '@/src/stores/DrawerStore'
import type { StandardChargeDetailStore } from '@/src/stores/StandardChargeDetailStore'
import type { StandardChargeDrawerTab } from './StandardChargeDrawerLayout.constants'
import { promptForUnsavedChanges } from './StandardChargeDrawerLayout.utils'

/**
 * Handler for leaving the drawer (used by UnsavedChangesPrompt)
 * Called when user confirms they want to discard changes via the browser navigation prompt
 * Marks form as saved to prevent prompt from showing again
 */
export const handleLeave = (detailStore: StandardChargeDetailStore) =>
  action(() => {
    // Mark as saved to prevent the prompt from showing again
    detailStore.markAsSaved()
  })

/**
 * Handler for tab change in the drawer
 */
export const handleTabChange = (
  drawerTabs: readonly StandardChargeDrawerTab[],
  chargesStore: ContractChargesStore | AllStandardChargesStore,
  contractId: string | undefined,
  standardChargeId: string | undefined
) =>
  action((key: React.Key) => {
    const selectedTabConfig = drawerTabs.find(tab => tab.id === key)
    if (selectedTabConfig && standardChargeId) {
      // Build params object conditionally based on what's available
      const params = contractId
        ? { contractId, standardChargeId }
        : { standardChargeId }

      chargesStore.ui.navigate({
        to: selectedTabConfig.route,
        params: params
      })
    }
  })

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
 * Navigates to the edit route which will auto-enter edit mode
 */
export const handleEditClick = action(
  (
    charge: ContractChargeEntity | null | undefined,
    chargesStore: ContractChargesStore | AllStandardChargesStore | null
  ) => {
    if (!chargesStore || !charge) return

    const isAllStandardChargesView =
      chargesStore instanceof AllStandardChargesStore

    if (isAllStandardChargesView) {
      // All standard charges context: navigate to all charges edit route
      chargesStore.ui.navigate({
        to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_EDIT,
        params: { standardChargeId: charge.id }
      })
    } else {
      // Contract context: navigate to contract edit route
      const contractId = chargesStore.contractId ?? charge.contractId
      chargesStore.ui.navigate({
        to: ROUTES.TRUE_PAY_STANDARD_CHARGE_EDIT,
        params: { contractId, standardChargeId: charge.id }
      })
    }
  }
)

/**
 * Handler for canceling edit mode
 * Prompts for unsaved changes, then closes the drawer by navigating to closeRoute
 */
export const handleCancelEdit = (
  detailStore: StandardChargeDetailStore,
  drawerStore: DrawerStore<ContractChargeEntity>,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
) =>
  action(async (): Promise<void> => {
    // Prompt for unsaved changes if needed
    const shouldProceed = await promptForUnsavedChanges(
      detailStore,
      true // Use "Back" label for cancel button
    )
    if (!shouldProceed) return

    // Mark as saved to prevent browser navigation prompt
    detailStore.markAsSaved()

    if (detailStore.isEditMode) {
      // Edit mode: navigate to view/summary mode
      const charge = detailStore.charge
      if (charge?.id && chargesStore) {
        const isAllStandardChargesView =
          chargesStore instanceof AllStandardChargesStore

        if (isAllStandardChargesView) {
          // All standard charges context (no contract ID)
          drawerStore.ui.navigate({
            to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY,
            params: { standardChargeId: charge.id }
          })
        } else {
          // Contract context: navigate to contract summary route
          const contractId = detailStore.contractId ?? charge.contractId
          drawerStore.ui.navigate({
            to: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
            params: { contractId, standardChargeId: charge.id }
          })
        }
      }
      return
    } else {
      // View, duplicate, or create mode: close the drawer
      drawerStore.close()
    }
  })

/**
 * Handler for saving charge edits, creating a new charge, or duplicating an existing charge
 * @param detailStore - The detail store managing drawer mode state
 * @param drawerStore - The drawer store for updating drawer data after save
 */
export const handleSaveEdit = (
  detailStore: StandardChargeDetailStore,
  drawerStore: DrawerStore<ContractChargeEntity>,
  chargesStore: ContractChargesStore | AllStandardChargesStore | null
) =>
  action(async (): Promise<void> => {
    const formData = detailStore.formData
    if (!formData) return

    // Validate the form before attempting to save
    const isValid = detailStore.validateForm()
    if (!isValid) {
      // Focus the first invalid field - inline validation provides user feedback
      setTimeout(() => {
        detailStore.focusFirstInvalidField()
      }, 0)
      return
    }

    detailStore.setSaving(true)

    try {
      // Helper function to safely parse numeric values
      const parseNumericValue = (value: string): number | undefined => {
        const trimmed = value.trim()
        if (!trimmed) return undefined
        const parsed = Number(trimmed)
        if (Number.isNaN(parsed)) return undefined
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
        detailStore.ui.toast({
          title: detailStore.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveError'
          ),
          description: detailStore.t(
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
      if (detailStore.shouldCreateOnSave) {
        // Create new charge (POST) - for both create and duplicate modes
        // Get contract ID from store, or from loaded charge in duplicate mode
        let contractId = detailStore.contractId

        // In duplicate mode, if store doesn't have contractId (e.g., AllStandardChargesStore),
        // get it from the detail store's loaded charge
        if (!contractId && detailStore.isDuplicateMode && detailStore.charge) {
          contractId = detailStore.charge.contractId
        }

        if (!contractId) {
          detailStore.setSaving(false)
          detailStore.ui.toast({
            title: detailStore.t(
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

        await detailStore.environment.contractsRestService.createStandardCharge(
          createData
        )

        // Show appropriate success message based on mode
        const successTitle = detailStore.isDuplicateMode
          ? detailStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateSuccess'
            )
          : detailStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.createSuccess'
            )

        const successDescription = detailStore.isDuplicateMode
          ? detailStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.duplicateDescription'
            )
          : detailStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.createDescription'
            )

        detailStore.ui.toast({
          title: successTitle,
          description: successDescription,
          variant: 'success'
        })
      } else {
        // Update existing charge (PATCH/PUT)
        // Get the charge ID from the detail store's loaded charge
        const chargeId = detailStore.charge?.id

        if (!chargeId) {
          detailStore.setSaving(false)
          detailStore.ui.toast({
            title: detailStore.t(
              'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveError'
            ),
            description:
              'Unable to update charge: charge identifier is missing. Please close and reopen the drawer.',
            variant: 'destructive'
          })
          return
        }

        // Update the existing charge
        const updateData: ContractDomain.ContractStandardChargePutRequest =
          updatedCharge

        const updatedChargeResponse =
          await detailStore.environment.contractsRestService.updateStandardCharge(
            chargeId,
            updateData
          )

        // Update the drawer data with the updated charge
        drawerStore.setData(new ContractChargeEntity(updatedChargeResponse))

        detailStore.ui.toast({
          title: detailStore.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.updateSuccess'
          ),
          description: detailStore.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.updateDescription'
          ),
          variant: 'success'
        })
      }

      // Refresh the grid to fetch the new/updated data
      chargesStore?.refreshGrid()

      // Mark as saved to bypass unsaved changes prompt
      // Must be called BEFORE navigation to prevent the prompt
      detailStore.markAsSaved()

      // In create/duplicate mode, close the drawer to return to the grid view
      // In edit mode, navigate to summary view to show the updated charge
      if (detailStore.shouldCreateOnSave) {
        drawerStore.close()
        return
      }
      // Edit mode: navigate to summary view
      const charge = detailStore.charge
      if (charge?.id && chargesStore) {
        const isAllStandardChargesView =
          chargesStore instanceof AllStandardChargesStore

        if (isAllStandardChargesView) {
          // All standard charges context (no contract ID)
          drawerStore.ui.navigate({
            to: ROUTES.TRUE_PAY_ALL_STANDARD_CHARGE_SUMMARY,
            params: { standardChargeId: charge.id }
          })
        } else {
          // Contract context: navigate to contract summary route
          const contractId = detailStore.contractId ?? charge.contractId
          drawerStore.ui.navigate({
            to: ROUTES.TRUE_PAY_STANDARD_CHARGE_SUMMARY,
            params: { contractId, standardChargeId: charge.id }
          })
        }
      }
    } catch (error) {
      detailStore.logger.error('Failed to save charge:', error)
      detailStore.ui.toast({
        title: detailStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveError'
        ),
        description: detailStore.t(
          'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.saveFailed'
        ),
        variant: 'destructive'
      })
    } finally {
      detailStore.setSaving(false)
    }
  })

/**
 * Handler for closing the drawer (resets edit/create mode)
 */
export const handleClose = action(
  async (
    detailStore: StandardChargeDetailStore,
    drawerStore: DrawerStore<ContractChargeEntity>
  ): Promise<void> => {
    // Prompt for unsaved changes if needed
    const shouldProceed = await promptForUnsavedChanges(detailStore)
    if (!shouldProceed) return

    // close the drawer - navigation will handle routing to the appropriate view
    drawerStore.close()
  }
)

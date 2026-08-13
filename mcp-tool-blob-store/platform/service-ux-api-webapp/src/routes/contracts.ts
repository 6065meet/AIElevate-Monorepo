import { Router } from 'express'
import { z } from 'zod'
import {
  getExceptionMessage,
  ValidationError
} from '@/library-common-resources/errors/exceptions'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

// TruePay ES entity schemas for parsing search results
const {
  TruePayContractSchema,
  TruePayPayerSchema,
  TruePayStandardChargeEntitySchema,
  TruePayProvisionSchema,
  TruePayModifierSchema
} = ContractDomain.validators

/**
 * @swagger
 * /contracts/payers:
 *   get:
 *     summary: List all contract payers
 *     description: Retrieves all payers associated with contracts.
 *     tags:
 *       - Contracts
 *     responses:
 *       200:
 *         description: Successfully retrieved payers list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of payers
 *                       example: 42
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of payer objects
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Internal identifier for this record
 *                         example: "payer-001"
 *                       payer_id:
 *                         type: string
 *                         description: Unique identifier for the payer
 *                         example: "BCBS-001"
 *                       payer_name:
 *                         type: string
 *                         description: Display name of the payer
 *                         example: "Blue Cross Blue Shield"
 *                     required:
 *                       - payer_id
 *                       - payer_name
 *               required:
 *                 - totals
 *                 - docs
 *       500:
 *         description: Internal server error
 */
router.get(
  '/payers',
  withValidators({
    method: 'get',
    path: '/contracts/payers',
    summary: 'List all contract payers',
    response: {
      description: 'List of payers',
      schema: ContractDomain.validators.PayersGetPaginatedResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts payers list',
      onError: 'Failed to retrieve contracts payers list'
    }
  })(async ({ send, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const index = appConfig.indices.truepayPayers

    const esQuery = {
      query: { match_all: {} },
      size: 1000
    }

    const searchResults = await dataService.searchDocuments(
      index,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    const truePayPayers = searchResults.parseHits(TruePayPayerSchema)

    send({
      totals: { count: truePayPayers.length },
      docs: truePayPayers
    })
  })
)

/**
 * @swagger
 * /contracts:
 *   get:
 *     summary: List all contracts
 *     description: Retrieves all contracts the user has access to. Returns contracts without the CMS metadata object.
 *     tags:
 *       - Contracts
 *     responses:
 *       200:
 *         description: Successfully retrieved contracts list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of contracts
 *                       example: 156
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of contract objects
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Internal identifier for this contract record
 *                         example: "contract-001"
 *                       contract_name:
 *                         type: string
 *                         description: Human-readable contract name
 *                         example: "Blue Cross PPO 2024"
 *                       payer_id:
 *                         type: string
 *                         description: Reference to the payer for this contract
 *                         example: "payer-001"
 *                       organization_ids:
 *                         type: array
 *                         items:
 *                           type: string
 *                         description: Organizations that this contract applies to
 *                         example: ["org-001", "org-002"]
 *                       effective_date_start:
 *                         type: string
 *                         format: date-time
 *                         description: Contract effective start date (ISO format)
 *                         example: "2024-01-01T00:00:00Z"
 *                       effective_date_end:
 *                         type: string
 *                         format: date-time
 *                         description: Contract effective end date (ISO format)
 *                         example: "2024-12-31T00:00:00Z"
 *                       status:
 *                         type: string
 *                         enum: [active, draft, expired, inactive]
 *                         description: Internal lifecycle status of the contract
 *                         example: "active"
 *                     required:
 *                       - id
 *                       - contract_name
 *                       - payer_id
 *                       - effective_date_start
 *                       - effective_date_end
 *                       - status
 *               required:
 *                 - totals
 *                 - docs
 *       500:
 *         description: Internal server error
 */
router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/contracts',
    summary: 'List all contracts',
    response: {
      description: 'List of contracts',
      schema: ContractDomain.validators.ContractsGetPaginatedResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts list',
      onError: 'Failed to retrieve contracts list'
    }
  })(async ({ send, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const contractsIndex = appConfig.indices.truepayContracts

    const esQuery = {
      query: { match_all: {} },
      size: 1000
    }

    const contractResults = await dataService.searchDocuments(
      contractsIndex,
      esQuery,
      userContext.requestId,
      userContext.userId
    )
    const truePayContracts = contractResults.parseHits(TruePayContractSchema)

    send({
      totals: { count: truePayContracts.length },
      docs: truePayContracts
    })
  })
)

/**
 * @swagger
 * /contracts/charges:
 *   get:
 *     summary: List all standard charges across all contracts
 *     description: Retrieves all standard charges from all contracts. Includes CMS price transparency fields.
 *     tags:
 *       - Contracts
 *     responses:
 *       200:
 *         description: Successfully retrieved charges list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of charges
 *                       example: 500
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of standard charge objects
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Internal identifier for this record
 *                         example: "charge-001"
 *                       contract_id:
 *                         type: string
 *                         description: Reference to the contract this charge belongs to
 *                         example: "contract-001"
 *                       description:
 *                         type: string
 *                         description: Plain-language description of the item or service
 *                         example: "Office visit, established patient"
 *                       code_type:
 *                         type: string
 *                         enum: [CPT, HCPCS, ICD, DRG, MS-DRG, R-DRG, S-DRG, APS-DRG, AP-DRG, APR-DRG, TRIS-DRG, APC, NDC, HIPPS, LOCAL, EAPG, CDT, RC, CDM]
 *                         description: Code type
 *                         example: "CPT"
 *                       code:
 *                         type: string
 *                         description: Billing code
 *                         example: "99213"
 *                       setting:
 *                         type: string
 *                         enum: [inpatient, outpatient, both]
 *                         description: Care setting
 *                         example: "outpatient"
 *                       payer_id:
 *                         type: string
 *                         description: Payer identifier for this rate line
 *                         example: "payer-001"
 *                       plan_name:
 *                         type: string
 *                         enum: [PPO, HMO, EPO, POS]
 *                         description: Plan name
 *                         example: "PPO"
 *                       methodology:
 *                         type: string
 *                         enum: [case rate, fee schedule, percent of total billed charges, per diem, other]
 *                         description: Contracting methodology
 *                         example: "fee schedule"
 *                       gross_charge:
 *                         type: number
 *                         description: Gross charge for the item or service
 *                         example: 150.00
 *                       discounted_cash:
 *                         type: number
 *                         description: Discounted cash price for self-pay
 *                         example: 120.00
 *                       standard_charge_dollar:
 *                         type: number
 *                         description: Payer-specific standard charge amount
 *                         example: 125.50
 *                       minimum_charge:
 *                         type: number
 *                         description: Minimum negotiated charge
 *                         example: 100.00
 *                       maximum_charge:
 *                         type: number
 *                         description: Maximum negotiated charge
 *                         example: 175.00
 *                     required:
 *                       - contract_id
 *                       - description
 *                       - code_type
 *                       - code
 *                       - setting
 *                       - payer_id
 *                       - plan_name
 *                       - methodology
 *               required:
 *                 - totals
 *                 - docs
 *       500:
 *         description: Internal server error
 */
router.get(
  '/charges',
  withValidators({
    method: 'get',
    path: '/contracts/charges',
    summary: 'List all standard charges across all contracts',
    response: {
      description: 'List of charges',
      schema: ContractDomain.validators.ContractChargesListResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved charges list',
      onError: 'Failed to retrieve charges list'
    }
  })(async ({ send, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const chargesIndex = appConfig.indices.contractStandardCharges

    const esQuery = {
      query: { match_all: {} },
      size: 10000
    }

    const searchResults = await dataService.searchDocuments(
      chargesIndex,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    const truePayCharges = searchResults.parseHits(
      TruePayStandardChargeEntitySchema
    )

    send({
      totals: { count: truePayCharges.length },
      docs: truePayCharges
    })
  })
)

/**
 * @swagger
 * /contracts/{id}/provisions:
 *   get:
 *     summary: List contract provisions
 *     description: Retrieves all provisions (business rules) for a specific contract.
 *     tags:
 *       - Contracts
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contract ID
 *         example: "contract-001"
 *     responses:
 *       200:
 *         description: Successfully retrieved provisions list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of provisions
 *                       example: 45
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of provision objects
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Internal identifier for this record
 *                         example: "provision-001"
 *                       contract_id:
 *                         type: string
 *                         description: Reference to the contract this provision belongs to
 *                         example: "contract-001"
 *                       payer_id:
 *                         type: string
 *                         description: Payer to which this provision applies
 *                         example: "payer-001"
 *                       plan_name:
 *                         type: string
 *                         enum: [PPO, HMO, EPO, POS]
 *                         description: Plan name this provision applies to
 *                         example: "PPO"
 *                       description:
 *                         type: string
 *                         description: Free-text description of the provision
 *                         example: "Stop-loss threshold of $50,000 per case"
 *                     required:
 *                       - contract_id
 *                       - payer_id
 *                       - plan_name
 *                       - description
 *               required:
 *                 - totals
 *                 - docs
 *       404:
 *         description: Contract not found
 *       500:
 *         description: Internal server error
 */
router.get(
  '/:id/provisions',
  withValidators({
    method: 'get',
    path: '/contracts/:id/provisions',
    summary: 'Get contract provisions by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: z.object({ id: z.string() })
    },
    response: {
      description: 'Contract provisions list',
      schema: ContractDomain.validators.ContractProvisionsListResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract provisions',
      onError: 'Failed to retrieve contract provisions'
    }
  })(async ({ send, params, sendNotFoundError, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const contractsIndex = appConfig.indices.truepayContracts
    const provisionsIndex = appConfig.indices.contractProvisions
    const contractId = params.id

    // Verify contract exists
    try {
      await dataService.getDocument(
        contractsIndex,
        contractId,
        userContext.requestId,
        userContext.userId
      )
    } catch {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    const esQuery = {
      query: { term: { 'contract_id.keyword': contractId } },
      size: 1000
    }

    const searchResults = await dataService.searchDocuments(
      provisionsIndex,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    const truePayProvisions = searchResults.parseHits(TruePayProvisionSchema)

    send({
      totals: { count: truePayProvisions.length },
      docs: truePayProvisions
    })
  })
)

/**
 * @swagger
 * /contracts/{id}/modifiers:
 *   get:
 *     summary: Get modifiers for a contract
 *     description: Retrieves all modifiers for a specific contract. Modifiers are payer-specific configurations.
 *     tags:
 *       - Contracts
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contract ID
 *         example: "contract-001"
 *     responses:
 *       200:
 *         description: Successfully retrieved modifiers list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of modifiers
 *                       example: 28
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of modifier objects
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Internal identifier for this record
 *                         example: "modifier-001"
 *                       contract_id:
 *                         type: string
 *                         description: Reference to the contract this modifier belongs to
 *                         example: "contract-001"
 *                       modifier_code:
 *                         type: string
 *                         description: Modifier code (e.g., '50', '62', '50|62')
 *                         example: "50"
 *                       modifier_description:
 *                         type: string
 *                         description: Base description of the modifier
 *                         example: "Bilateral procedure"
 *                       license_number:
 *                         type: string
 *                         description: Optional license number for state-specific licensing
 *                         example: "LIC-12345"
 *                       payer_id:
 *                         type: string
 *                         description: Payer associated with this modifier
 *                         example: "payer-001"
 *                       plan_name:
 *                         type: string
 *                         enum: [PPO, HMO, EPO, POS]
 *                         description: Plan associated with this modifier
 *                         example: "PPO"
 *                       payer_modifier_description:
 *                         type: string
 *                         description: Payer-specific description for the modifier
 *                         example: "Bilateral procedure - 150% of fee schedule"
 *                     required:
 *                       - contract_id
 *                       - modifier_code
 *                       - modifier_description
 *                       - payer_id
 *                       - plan_name
 *                       - payer_modifier_description
 *               required:
 *                 - totals
 *                 - docs
 *       404:
 *         description: Contract not found
 *       500:
 *         description: Internal server error
 */
router.get(
  '/:id/modifiers',
  withValidators({
    method: 'get',
    path: '/contracts/:id/modifiers',
    summary: 'Get modifiers for a contract',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: z.object({ id: z.string() })
    },
    response: {
      description: 'Contract modifiers list',
      schema: ContractDomain.validators.ContractModifiersListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract modifiers',
      onError: 'Failed to retrieve contract modifiers'
    }
  })(async ({ send, params, sendNotFoundError, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const contractsIndex = appConfig.indices.truepayContracts
    const modifiersIndex = appConfig.indices.contractModifiers
    const contractId = params.id

    // Verify contract exists
    try {
      await dataService.getDocument(
        contractsIndex,
        contractId,
        userContext.requestId,
        userContext.userId
      )
    } catch {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Query all modifiers for this contract
    const esQuery = {
      query: { term: { 'contract_id.keyword': contractId } },
      size: 10000
    }

    const searchResults = await dataService.searchDocuments(
      modifiersIndex,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    const truePayModifiers = searchResults.parseHits(TruePayModifierSchema)

    send({
      totals: { count: truePayModifiers.length },
      docs: truePayModifiers
    })
  })
)

/**
 * @swagger
 * /contracts/{id}/charges:
 *   get:
 *     summary: Get charges for a contract
 *     description: Retrieves all standard charges (fee schedules) for a specific contract. Includes CMS price transparency fields.
 *     tags:
 *       - Contracts
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Contract ID
 *         example: "contract-001"
 *     responses:
 *       200:
 *         description: Successfully retrieved charges list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totals:
 *                   type: object
 *                   properties:
 *                     count:
 *                       type: integer
 *                       minimum: 0
 *                       description: Total number of charges
 *                       example: 156
 *                   required:
 *                     - count
 *                 docs:
 *                   type: array
 *                   description: Array of standard charge objects
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                         description: Internal identifier for this record
 *                         example: "charge-001"
 *                       contract_id:
 *                         type: string
 *                         description: Reference to the contract this charge belongs to
 *                         example: "contract-001"
 *                       description:
 *                         type: string
 *                         description: Plain-language description of the item or service
 *                         example: "Office visit, established patient"
 *                       code_type:
 *                         type: string
 *                         enum: [CPT, HCPCS, ICD, DRG, MS-DRG, R-DRG, S-DRG, APS-DRG, AP-DRG, APR-DRG, TRIS-DRG, APC, NDC, HIPPS, LOCAL, EAPG, CDT, RC, CDM]
 *                         description: Code type
 *                         example: "CPT"
 *                       code:
 *                         type: string
 *                         description: Billing code
 *                         example: "99213"
 *                       setting:
 *                         type: string
 *                         enum: [inpatient, outpatient, both]
 *                         description: Care setting
 *                         example: "outpatient"
 *                       payer_id:
 *                         type: string
 *                         description: Payer identifier for this rate line
 *                         example: "payer-001"
 *                       plan_name:
 *                         type: string
 *                         enum: [PPO, HMO, EPO, POS]
 *                         description: Plan name
 *                         example: "PPO"
 *                       methodology:
 *                         type: string
 *                         enum: [case rate, fee schedule, percent of total billed charges, per diem, other]
 *                         description: Contracting methodology
 *                         example: "fee schedule"
 *                       gross_charge:
 *                         type: number
 *                         description: Gross charge for the item or service
 *                         example: 150.00
 *                       discounted_cash:
 *                         type: number
 *                         description: Discounted cash price for self-pay
 *                         example: 120.00
 *                       standard_charge_dollar:
 *                         type: number
 *                         description: Payer-specific standard charge amount
 *                         example: 125.50
 *                       minimum_charge:
 *                         type: number
 *                         description: Minimum negotiated charge
 *                         example: 100.00
 *                       maximum_charge:
 *                         type: number
 *                         description: Maximum negotiated charge
 *                         example: 175.00
 *                     required:
 *                       - contract_id
 *                       - description
 *                       - code_type
 *                       - code
 *                       - setting
 *                       - payer_id
 *                       - plan_name
 *                       - methodology
 *               required:
 *                 - totals
 *                 - docs
 *       404:
 *         description: Contract not found
 *       500:
 *         description: Internal server error
 */
router.get(
  '/:id/charges',
  withValidators({
    method: 'get',
    path: '/contracts/:id/charges',
    summary: 'Get charges for a contract',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: z.object({ id: z.string() })
    },
    response: {
      description: 'Contract charges list',
      schema: ContractDomain.validators.ContractChargesListResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract charges',
      onError: 'Failed to retrieve contract charges'
    }
  })(async ({ send, params, sendNotFoundError, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const contractsIndex = appConfig.indices.truepayContracts
    const chargesIndex = appConfig.indices.contractStandardCharges
    const contractId = params.id

    // Verify contract exists
    try {
      await dataService.getDocument(
        contractsIndex,
        contractId,
        userContext.requestId,
        userContext.userId
      )
    } catch {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Query all charges for this contract
    const esQuery = {
      query: { term: { 'contract_id.keyword': contractId } },
      size: 10000
    }

    const searchResults = await dataService.searchDocuments(
      chargesIndex,
      esQuery,
      userContext.requestId,
      userContext.userId
    )

    const truePayCharges = searchResults.parseHits(
      TruePayStandardChargeEntitySchema
    )

    send({
      totals: { count: truePayCharges.length },
      docs: truePayCharges
    })
  })
)

router.patch(
  '/:id/charges/:chargeId',
  withValidators({
    method: 'patch',
    path: '/contracts/:id/charges/:chargeId',
    summary: 'Update contract charge by contract ID and charge ID',
    params: {
      description: 'Parameters for retrieving a contract and charge by IDs',
      schema: z.any()
    },
    response: {
      description: 'Contract charge details',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract charge',
      onError: 'Failed to update contract charge'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.patch(
  '/:id/provisions/:chargeId',
  withValidators({
    method: 'patch',
    path: '/contracts/:id/provisions/:chargeId',
    summary: 'Update contract provision by contract ID and provision ID',
    params: {
      description: 'Parameters for retrieving a contract and provision by IDs',
      schema: z.any()
    },
    response: {
      description: 'Contract provision details',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract provision',
      onError: 'Failed to update contract provision'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.patch(
  '/:id/modifiers/:chargeId',
  withValidators({
    method: 'patch',
    path: '/contracts/:id/modifiers/:chargeId',
    summary: 'Update contract modifier by contract ID and modifier ID',
    params: {
      description: 'Parameters for retrieving a contract and modifier by IDs',
      schema: z.any()
    },
    response: {
      description: 'Contract modifier details',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract modifier',
      onError: 'Failed to update contract modifier'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.post(
  '/upload/agent',
  withValidators({
    method: 'post',
    path: '/contracts/upload/agent',
    summary: 'Upload a file for LLM agent bulk contract processing',
    response: {
      description: 'Contract upload response',
      schema: ContractDomain.validators.ContractUploadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully uploaded contract',
      onError: 'Failed to upload contract'
    }
  })(async ({ req, send, locals, userContext }) => {
    // Get content-length from headers to know total size
    const contentLength = req.headers['content-length']
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0

    if (!totalBytes) {
      throw new ValidationError('Content-Length header is required')
    }

    const contentType = req.headers['content-type']

    // Verify content type is multipart/form-data
    if (!contentType?.includes('multipart/form-data')) {
      throw new ValidationError(
        'Invalid content type. Expected multipart/form-data for file upload'
      )
    }

    const result =
      await locals.environment.contractsController.uploadContractFileAndSendToProcessing(
        req,
        totalBytes,
        userContext.requestId,
        userContext.userId
      )

    send(result)
  })
)

// SSE endpoint for real-time upload progress tracking
// Client opens this connection before starting the upload
router.get('/:id/upload/progress', async (req, res) => {
  const contractId = req.params.id

  try {
    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no') // Disable nginx buffering

    // Send initial connection event
    res.write(`data: ${JSON.stringify({ type: 'connected', contractId })}\n\n`)

    let lastProgress: Awaited<
      ReturnType<typeof res.locals.environment.contractsController.readProgress>
    > = null
    let consecutiveErrors = 0
    const MAX_CONSECUTIVE_ERRORS = 10 // ~3 seconds of failures (300ms * 10)

    // Poll progress file for updates
    const progressInterval = setInterval(async () => {
      try {
        const progress =
          await res.locals.environment.contractsController.readProgress(
            contractId
          )

        // Reset error counter on successful read
        consecutiveErrors = 0

        if (!progress) {
          // Progress file doesn't exist yet or was deleted (upload complete)
          if (lastProgress?.status === 'uploaded') {
            // Upload completed and file was cleaned up
            clearInterval(progressInterval)
            res.end()
          }
          return
        }

        // Only send update if progress changed
        if (JSON.stringify(progress) !== JSON.stringify(lastProgress)) {
          lastProgress = progress

          if (progress.status === 'uploading') {
            res.write(`data: ${JSON.stringify(progress)}\n\n`)
          } else if (progress.status === 'uploaded') {
            // Send final uploaded status
            res.write(
              `data: ${JSON.stringify({
                fileId: progress.fileId,
                size: progress.receivedBytes,
                status: 'uploaded' as const,
                uploadedAt: progress.uploadedAt
              })}\n\n`
            )

            // End connection after final status
            clearInterval(progressInterval)
            res.end()
          } else if (progress.status === 'error') {
            // Send error status
            res.write(
              `data: ${JSON.stringify({
                fileId: progress.fileId,
                status: 'error' as const,
                error: progress.error
              })}\n\n`
            )

            clearInterval(progressInterval)
            res.end()
          }
        }
      } catch (error) {
        consecutiveErrors++

        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          // Too many failures - notify client and stop polling
          res.write(
            `data: ${JSON.stringify({
              contractId,
              status: 'error' as const,
              error: 'Failed to read upload progress after multiple attempts'
            })}\n\n`
          )

          clearInterval(progressInterval)
          res.end()
        }
        // Otherwise continue polling silently for transient errors
      }
    }, 300) // Poll every 300ms

    // Cleanup on client disconnect
    req.on('close', () => {
      clearInterval(progressInterval)
      res.end()
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to initialize progress tracking',
      message: getExceptionMessage(error)
    })
  }
})

router.post(
  '/:id/deactivate',
  withValidators({
    method: 'post',
    path: '/contracts/:id/deactivate',
    summary: 'Deactivate a contract',
    params: {
      description: 'Parameters for deactivating a contract',
      schema: z.any()
    },
    response: {
      description: 'Result of deactivation',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully deactivated contract',
      onError: 'Failed to deactivate contract'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.delete(
  '/:id',
  withValidators({
    method: 'delete',
    path: '/contracts/:id',
    summary: 'Delete a contract',
    params: {
      description: 'Parameters for deleting a contract',
      schema: z.any()
    },
    response: {
      description: 'Result of deletion',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully deleted contract',
      onError: 'Failed to delete contract'
    }
  })(async ({ sendNotImplementedError }) => {
    return sendNotImplementedError({
      error: 'Not implemented'
    })
  })
)

router.get(
  '/:id',
  withValidators({
    method: 'get',
    path: '/contracts/:id',
    summary: 'Get contract by ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: z.object({ id: z.string() })
    },
    response: {
      description: 'Contract details',
      schema: ContractDomain.validators.ContractDetailsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract details',
      onError: 'Failed to retrieve contract details'
    }
  })(async ({ params, send, sendNotFoundError, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const contractsIndex = appConfig.indices.truepayContracts

    try {
      const contractDoc = await dataService.getDocument(
        contractsIndex,
        params.id,
        userContext.requestId,
        userContext.userId
      )

      return send(contractDoc)
    } catch {
      return sendNotFoundError({
        error: `Contract with ID ${params.id} not found`
      })
    }
  })
)

router.patch(
  '/:id',
  withValidators({
    method: 'patch',
    path: '/contracts/:id',
    summary: 'Update contract by ID',
    params: {
      description: 'Parameters for updating a contract by ID',
      schema: z.object({ id: z.string() })
    },
    body: {
      description: 'Contract update data',
      schema: ContractDomain.validators.ContractPatchRequestSchema
    },
    response: {
      description: 'Updated contract details',
      schema: ContractDomain.validators.ContractPatchResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully updated contract details',
      onError: 'Failed to update contract details'
    }
  })(async ({ params, body, send, sendNotFoundError, locals, userContext }) => {
    const { dataService, appConfig } = locals.environment
    const contractsIndex = appConfig.indices.truepayContracts

    let existingContract: ContractDomain.TruePayContract
    try {
      const contractDoc = await dataService.getDocument(
        contractsIndex,
        params.id,
        userContext.requestId,
        userContext.userId
      )
      existingContract = TruePayContractSchema.parse(contractDoc)
    } catch {
      return sendNotFoundError({
        error: `Contract with ID ${params.id} not found`
      })
    }

    // Build updated contract document
    const updatedContract = { ...existingContract }
    if (body.name !== undefined) {
      updatedContract.contract_name = body.name
    }
    if (body.organizationIds !== undefined) {
      updatedContract.organization_ids = body.organizationIds
    }
    if (body.effectiveDate !== undefined) {
      updatedContract.effective_date_start = body.effectiveDate
    }
    if (body.endDate !== undefined) {
      updatedContract.effective_date_end = body.endDate
    }
    if (body.provider !== undefined && updatedContract.cms) {
      updatedContract.cms.hospital_name = body.provider
    }

    // Persist to ES
    await dataService.createOrUpdateDocument(
      contractsIndex,
      params.id,
      updatedContract,
      userContext.requestId,
      userContext.userId
    )

    // Return the updated fields as response
    const response: ContractDomain.ContractPatchResponse = {
      name: updatedContract.contract_name,
      payer: body.payer || '', // Payer is at charge level, not contract level
      provider: updatedContract.cms?.hospital_name || '',
      organizationIds: updatedContract.organization_ids || [],
      effectiveDate: updatedContract.effective_date_start,
      endDate: updatedContract.effective_date_end
    }

    return send(response)
  })
)

router.post(
  '/',
  withValidators({
    method: 'post',
    path: '/contracts',
    summary: 'Create a contract',
    body: {
      description: 'Body parameters for creating a contract',
      schema: ContractDomain.validators.ContractCreateRequestSchema
    },
    response: {
      description: 'Contract creation response with upload URL',
      schema: ContractDomain.validators.ContractCreateResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully created contract',
      onError: 'Failed to create contract'
    }
  })(async ({ body, send }) => {
    // Generate a unique contract ID
    const contractId = `contract-${Date.now()}-${Math.random().toString(36).substring(7)}`

    // Create the upload URL for the UI to use
    const uploadUrl = `/contracts/${contractId}/upload`

    // TODO: Persist contract metadata to database
    // For now, just return the response with ID and upload URL

    send({
      id: contractId,
      uploadUrl
    })
  })
)

export { router as contractsRouter }

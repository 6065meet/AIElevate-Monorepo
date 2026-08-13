import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { Fixtures } from '@/library-common-resources/testing/fixtures'
import { ValidatorMiddlewareFactory } from '@/library-common-resources/utils/middlewares/ValidatorMiddlewareFactory'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { getValidatorMiddlewareFactoryParams } from '@/src/lib/validatorMiddlewareFactory'

const router = Router()

const withValidators = new ValidatorMiddlewareFactory(
  getValidatorMiddlewareFactoryParams()
).create()

// Generate a random number of contracts between 50 and 150
const randomContractCount = Fixtures.utils.random(50, 150)
const contractsFixtures = Fixtures.contracts({
  seed: 1,
  count: randomContractCount
})

router.get(
  '/payers',
  withValidators({
    method: 'get',
    path: '/contracts/payers',
    summary: 'List contracts payers',
    response: {
      description: 'List of contracts payers',
      schema: ContractDomain.validators.PayersGetResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts payers list',
      onError: 'Failed to retrieve contracts payers list'
    }
  })(async ({ send }) => {
    const payers = contractsFixtures.payers.list({ count: 5 })
    send(payers)
  })
)

router.get(
  '/',
  withValidators({
    method: 'get',
    path: '/contracts',
    summary: 'List contracts',
    response: {
      description: 'List of contracts',
      schema: ContractDomain.validators.ContractsGetResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contracts list',
      onError: 'Failed to retrieve contracts list'
    }
  })(async ({ send, locals }) => {
    const orgs =
      await locals.environment.organizationsController.getAllOrganizations()

    const contracts = contractsFixtures.contracts.list({
      orgIds: Fixtures.utils.getIds(orgs)
    })

    send(contracts)
  })
)

router.get(
  '/template',
  withValidators({
    method: 'get',
    path: '/contracts/template',
    summary: 'Get contract template',
    response: {
      description: 'Contract template text',
      schema: ContractDomain.validators.ContractTemplateGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract template',
      onError: 'Failed to retrieve contract template'
    }
  })(async ({ send }) => {
    const template = {
      template: contractsFixtures.template
    }

    send(template)
  })
)

router.post(
  '/:id/provisions',
  withValidators({
    method: 'post',
    path: '/contracts/:id/provisions',
    summary: 'Get contract provisions by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    body: {
      description: 'Request body for filtering and pagination',
      schema: ContractDomain.validators.ContractProvisionsListRequestSchema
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
  })(async ({ send, params, body, sendNotFoundError }) => {
    const contractId = params.id

    // Verify contract exists
    const contract = contractsFixtures.contracts.byId(contractId)
    if (!contract) {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Get all provisions for this contract
    const allProvisions = contractsFixtures.provisions.list({ contractId })

    // Apply filtering if provided
    let filteredProvisions = allProvisions
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredProvisions = allProvisions.filter(provision => {
        // Search across payer, plan, and description
        return (
          provision.payer.toLowerCase().includes(searchLower) ||
          provision.plan.toLowerCase().includes(searchLower) ||
          provision.description.toLowerCase().includes(searchLower)
        )
      })
    }
    if (body?.payer) {
      const payerLC = body.payer.toLowerCase()
      filteredProvisions = filteredProvisions.filter(
        p => p.payer.toLowerCase() === payerLC
      )
    }
    if (body?.plan) {
      const bodyPlan = body.plan
      filteredProvisions = filteredProvisions.filter(p => p.plan === bodyPlan)
    }

    // Handle pagination
    const paging = body?.paging
    let pageProvisions: typeof allProvisions
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pageProvisions = filteredProvisions.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pageProvisions = filteredProvisions.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination (simulated - in real implementation would use ES search_after)
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        // Find the index after the last item from previous page
        // In real implementation, ES would handle this with search_after
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredProvisions.findIndex(p => p.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pageProvisions = filteredProvisions.slice(
        startIndex,
        startIndex + pageSize
      )

      // Set searchAfter for next page (use last item's ID)
      if (
        pageProvisions.length > 0 &&
        startIndex + pageSize < filteredProvisions.length
      ) {
        const lastProvision = pageProvisions[pageProvisions.length - 1]
        searchAfter = [lastProvision.id]
      }
    }

    send({
      totals: {
        count: filteredProvisions.length
      },
      docs: pageProvisions,
      searchAfter
    })
  })
)

router.post(
  '/:id/modifiers',
  withValidators({
    method: 'post',
    path: '/contracts/:id/modifiers',
    summary: 'Get contract modifiers by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    body: {
      description: 'Request body for filtering and pagination',
      schema: ContractDomain.validators.ContractModifiersListRequestSchema
    },
    response: {
      description: 'Contract modifiers list',
      schema: ContractDomain.validators.ContractModifiersListResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract modifiers',
      onError: 'Failed to retrieve contract modifiers'
    }
  })(async ({ send, params, body, sendNotFoundError }) => {
    const contractId = params.id

    // Verify contract exists
    const contract = contractsFixtures.contracts.byId(contractId)
    if (!contract) {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Get all modifiers for this contract
    const allModifiers = contractsFixtures.modifiers.list({ contractId })

    // Apply filtering if provided
    let filteredModifiers = allModifiers
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredModifiers = allModifiers.filter(modifier => {
        // Search across modifier, licenseNumber, payer, plan, and description
        return (
          modifier.modifier.toLowerCase().includes(searchLower) ||
          modifier.licenseNumber.toLowerCase().includes(searchLower) ||
          modifier.payer.toLowerCase().includes(searchLower) ||
          modifier.plan.toLowerCase().includes(searchLower) ||
          modifier.description.toLowerCase().includes(searchLower)
        )
      })
    }
    if (body?.licenseNumber) {
      const licenseNumberLC = body.licenseNumber.toLowerCase()
      filteredModifiers = filteredModifiers.filter(
        m => m.licenseNumber.toLowerCase() === licenseNumberLC
      )
    }
    if (body?.payer) {
      const payerLC = body.payer.toLowerCase()
      filteredModifiers = filteredModifiers.filter(
        m => m.payer.toLowerCase() === payerLC
      )
    }
    if (body?.plan) {
      const bodyPlan = body.plan
      filteredModifiers = filteredModifiers.filter(m => m.plan === bodyPlan)
    }

    // Handle pagination
    const paging = body?.paging
    let pageModifiers: typeof allModifiers
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pageModifiers = filteredModifiers.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pageModifiers = filteredModifiers.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination (simulated - in real implementation would use ES search_after)
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        // Find the index after the last item from previous page
        // In real implementation, ES would handle this with search_after
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredModifiers.findIndex(m => m.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pageModifiers = filteredModifiers.slice(startIndex, startIndex + pageSize)

      // Set searchAfter for next page (use last item's ID)
      if (
        pageModifiers.length > 0 &&
        startIndex + pageSize < filteredModifiers.length
      ) {
        const lastModifier = pageModifiers[pageModifiers.length - 1]
        searchAfter = [lastModifier.id]
      }
    }

    send({
      totals: {
        count: filteredModifiers.length
      },
      docs: pageModifiers,
      searchAfter
    })
  })
)

router.post(
  '/:id/charges',
  withValidators({
    method: 'post',
    path: '/contracts/:id/charges',
    summary: 'Get contract charges by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    body: {
      description: 'Request body for filtering and pagination',
      schema: ContractDomain.validators.ContractChargesListRequestSchema
    },
    response: {
      description: 'Contract charges list',
      schema: ContractDomain.validators.ContractChargesListResponseSchema,
      parsingStrategy: 'strict'
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract charges',
      onError: 'Failed to retrieve contract charges'
    }
  })(async ({ send, params, body, sendNotFoundError }) => {
    const contractId = params.id

    // Verify contract exists
    const contract = contractsFixtures.contracts.byId(contractId)
    if (!contract) {
      return sendNotFoundError({
        error: `Contract with ID ${contractId} not found`
      })
    }

    // Get all charges for this contract
    const allCharges = contractsFixtures.charges.list({ contractId })

    // Apply filtering if provided
    let filteredCharges = allCharges
    if (body?.search) {
      const searchLower = body.search.toLowerCase()
      filteredCharges = allCharges.filter(charge => {
        // Search across code, codeType, and values
        return (
          charge.code.toLowerCase().includes(searchLower) ||
          charge.codeType.toLowerCase().includes(searchLower) ||
          charge.values.some(
            v =>
              v.value?.toLowerCase().includes(searchLower) ||
              v.label.toLowerCase().includes(searchLower)
          )
        )
      })
    }
    if (body?.codeType) {
      filteredCharges = filteredCharges.filter(
        c => c.codeType === body.codeType
      )
    }
    if (body?.code) {
      filteredCharges = filteredCharges.filter(c => c.code === body.code)
    }

    // Handle pagination
    const paging = body?.paging
    let pageCharges: typeof allCharges
    let searchAfter: (string | number)[] | undefined

    if (!paging) {
      // No pagination specified - return first 50 items
      pageCharges = filteredCharges.slice(0, 50)
    } else if (paging.type === 'limit-offset') {
      // Limit/offset pagination
      const { limit, offset } = paging
      pageCharges = filteredCharges.slice(offset, offset + limit)
    } else {
      // Bookmark-based pagination (simulated - in real implementation would use ES search_after)
      const { pageSize, searchAfter: currentSearchAfter } = paging

      let startIndex = 0
      if (currentSearchAfter && currentSearchAfter.length > 0) {
        // Find the index after the last item from previous page
        // In real implementation, ES would handle this with search_after
        const lastId = currentSearchAfter[0] as string
        const lastIndex = filteredCharges.findIndex(c => c.id === lastId)
        startIndex = lastIndex >= 0 ? lastIndex + 1 : 0
      }

      pageCharges = filteredCharges.slice(startIndex, startIndex + pageSize)

      // Set searchAfter for next page (use last item's ID)
      if (
        pageCharges.length > 0 &&
        startIndex + pageSize < filteredCharges.length
      ) {
        const lastCharge = pageCharges[pageCharges.length - 1]
        searchAfter = [lastCharge.id]
      }
    }

    send({
      totals: {
        count: filteredCharges.length
      },
      docs: pageCharges,
      searchAfter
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

router.get(
  '/:id/provisions',
  withValidators({
    method: 'get',
    path: '/contracts/:id/provisions',
    summary: 'Get contract provisions by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    response: {
      description: 'Contract provisions list',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract provisions',
      onError: 'Failed to retrieve contract provisions'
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

router.get(
  '/:id/modifiers',
  withValidators({
    method: 'get',
    path: '/contracts/:id/modifiers',
    summary: 'Get contract modifiers by contract ID',
    params: {
      description: 'Parameters for retrieving a contract by ID',
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    response: {
      description: 'Contract modifiers list',
      schema: z.any()
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract modifiers',
      onError: 'Failed to retrieve contract modifiers'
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

router.put(
  '/:id/upload',
  withValidators({
    method: 'put',
    path: '/contracts/:id/upload',
    summary: 'Upload a contract file',
    response: {
      description: 'Contract upload response',
      schema: ContractDomain.validators.ContractUploadResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully uploaded contract',
      onError: 'Failed to upload contract'
    }
  })(async ({ req, send }) => {
    const contractId = req.params.id as string

    // Get content-length from headers to know total size
    const contentLength = req.headers['content-length']
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0

    if (!totalBytes) {
      throw new Error('Content-Length header is required')
    }

    let receivedBytes = 0

    // Stream the request body and track progress
    await new Promise<void>((resolve, reject) => {
      req.on('data', (chunk: Buffer) => {
        receivedBytes += chunk.length

        // In a real implementation, you'd write chunks to storage here
        // (e.g., S3 multipart upload, Azure Blob blocks, file system, etc.)
      })

      req.on('end', () => {
        resolve()
      })

      req.on('error', error => {
        reject(error)
      })
    })

    // After streaming is complete, send the final response
    send({
      contractId,
      size: receivedBytes,
      status: 'uploaded' as const,
      uploadedAt: new Date().toISOString()
    })
  })
)

// SSE endpoint for real-time upload progress tracking
// Client opens this connection before starting the upload
router.get('/:id/upload/progress', (req, res) => {
  const contractId = req.params.id

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no') // Disable nginx buffering

  // Send initial connection event
  res.write(`data: ${JSON.stringify({ type: 'connected', contractId })}\n\n`)

  // In a real implementation, you would:
  // 1. Subscribe to progress updates from a message queue/pub-sub
  // 2. Listen for upload events from the upload handler
  // 3. Stream progress as it happens

  // For this mock, simulate progress updates
  const totalBytes = 2500000 // 2.5 MB
  let receivedBytes = 0
  const uploadId = randomUUID()

  const progressInterval = setInterval(() => {
    // Simulate incremental upload progress
    const increment = Math.floor(Math.random() * 300000) + 100000 // 100KB - 400KB chunks
    receivedBytes = Math.min(receivedBytes + increment, totalBytes)

    const progressData = {
      contractId,
      receivedBytes,
      totalBytes,
      status: 'in_progress' as const,
      uploadId
    }

    res.write(`data: ${JSON.stringify(progressData)}\n\n`)

    // Complete the upload
    if (receivedBytes >= totalBytes) {
      clearInterval(progressInterval)

      const completeData = {
        contractId,
        size: totalBytes,
        status: 'uploaded' as const,
        uploadedAt: new Date().toISOString()
      }

      res.write(`data: ${JSON.stringify(completeData)}\n\n`)
      res.end()
    }
  }, 200) // Update every 200ms for smooth progress

  // Cleanup on client disconnect
  req.on('close', () => {
    clearInterval(progressInterval)
    res.end()
  })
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
      schema: ContractDomain.validators.ContractDetailsGetRequestSchema
    },
    response: {
      description: 'Contract details',
      schema: ContractDomain.validators.ContractDetailsGetResponseSchema
    },
    loggerMessages: {
      onSuccess: 'Successfully retrieved contract details',
      onError: 'Failed to retrieve contract details'
    }
  })(async ({ params, send, sendNotFoundError }) => {
    const contract = contractsFixtures.contracts.byId(params.id)

    if (!contract) {
      sendNotFoundError({
        error: `Contract with ID ${params.id} not found`
      })
      return
    }

    return send(contract)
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
  })(async ({ params, body, send, sendNotFoundError }) => {
    const contract = contractsFixtures.contracts.byId(params.id)

    if (!contract) {
      sendNotFoundError({
        error: `Contract with ID ${params.id} not found`
      })
      return
    }

    // Update contract fields if provided
    if (body.name !== undefined) {
      contract.contractName = body.name
    }
    if (body.payer !== undefined) {
      contract.payer = body.payer
    }
    if (body.provider !== undefined) {
      contract.provider = body.provider
    }
    if (body.organizationIds !== undefined) {
      contract.organizationIds = body.organizationIds
    }
    if (body.effectiveDate !== undefined) {
      contract.effectiveDate = body.effectiveDate
    }
    if (body.endDate !== undefined) {
      contract.endDate = body.endDate
    }

    // Return the updated fields as response
    const response: ContractDomain.ContractPatchResponse = {
      name: contract.contractName,
      payer: contract.payer,
      provider: contract.provider,
      organizationIds: contract.organizationIds,
      effectiveDate: contract.effectiveDate,
      endDate: contract.endDate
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

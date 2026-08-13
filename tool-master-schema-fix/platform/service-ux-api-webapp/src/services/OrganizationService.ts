import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import {
  EmailDigestDomain,
  shouldHideEmailDigestSchedulerNextSendDate
} from '@/library-common-resources/validators/domains/EmailDigest'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import { BaseEnvironment } from '@/src/environment/BaseEnvironment'
import { ESUtils } from '@/src/lib/elasticSearch'
import type { RemoveOrphanStats } from '@/src/lib/elasticSearch/removeOrphanIds/types'

export class OrganizationService extends BaseEnvironment {
  private readonly _claimArtifactCleanupBatchSize = 10

  /**
   * Public API Methods
   */

  /**
   * Cleans up references to deleted organizations across the system.
   *
   * Runs in three phases to preserve the breadcrumbs used for claim cleanup:
   *
   * 1. Dry-run scan of contracts and schedulers to collect deleted org IDs
   *    without modifying any documents.
   * 2. Claim-artifact cleanup using the collected org IDs. If this fails, the
   *    error is propagated and Phase 3 is skipped, leaving org IDs intact in
   *    contracts/schedulers so the next cron run can retry.
   * 3. Actual orphan-reference removal from contracts, schedulers, and legacy
   *    schedulers. This only runs after claim cleanup has succeeded.
   *
   * A failure in any phase is logged and re-thrown.
   */
  async cleanupOrphanOrganizationReferences(
    // pass deletedOrgIds when called from OrganizationsController.deleteOrganization, can by also by empty when called from cron job
    deletedOrgIds: string[],
    userContext: UserDomain.UserContext
  ): Promise<{
    contracts: RemoveOrphanStats
    emailDigestSchedulers: RemoveOrphanStats
    emailDigestSchedulersLegacyFix: { updated: number }
    claimCleanup: { organizationsRequested: number }
  }> {
    // Phase 1: dry-run scan to collect deleted org IDs before any writes.
    const deletedOrganizationIds = new Set<string>(deletedOrgIds)

    await Promise.allSettled([
      this.cleanupOrphanOrganizationReferencesInContracts(
        userContext,
        deletedOrganizationIds,
        true
      ),
      this.cleanupOrphanOrganizationReferencesInEmailDigestSchedulers(
        userContext,
        deletedOrganizationIds,
        true
      )
    ])

    // Phase 2: claim cleanup while breadcrumbs are still intact in ES.
    // If this fails, Phase 3 is skipped so org IDs stay in contracts/schedulers
    // for the next cron run to retry.
    const claimCleanupResult =
      await this.cleanupClaimsArtifactsForDeletedOrganizations(
        deletedOrganizationIds,
        userContext
      )

    // Phase 3: remove orphan references now that claim cleanup has succeeded.
    const [contractsResult, emailDigestSchedulersResult, legacyFixResult] =
      await Promise.allSettled([
        this.cleanupOrphanOrganizationReferencesInContracts(userContext),
        this.cleanupOrphanOrganizationReferencesInEmailDigestSchedulers(
          userContext
        ),
        this.fixLegacyEmptyOrgIdSchedulers(userContext)
      ])

    if (contractsResult.status === 'rejected') {
      this.logger.error({
        message: 'Cleanup orphan organizations: contracts domain failed',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { error: contractsResult.reason }
      })
    }

    if (emailDigestSchedulersResult.status === 'rejected') {
      this.logger.error({
        message:
          'Cleanup orphan organizations: emailDigestSchedulers domain failed',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { error: emailDigestSchedulersResult.reason }
      })
    }

    if (legacyFixResult.status === 'rejected') {
      this.logger.error({
        message:
          'Cleanup orphan organizations: legacy empty org ID schedulers fix failed',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { error: legacyFixResult.reason }
      })
    }

    if (
      contractsResult.status === 'rejected' ||
      emailDigestSchedulersResult.status === 'rejected' ||
      legacyFixResult.status === 'rejected'
    ) {
      throw new Error(
        'One or more cleanup domains failed; see individual error logs'
      )
    }

    return {
      contracts: contractsResult.value,
      emailDigestSchedulers: emailDigestSchedulersResult.value,
      emailDigestSchedulersLegacyFix: legacyFixResult.value,
      claimCleanup: claimCleanupResult
    }
  }

  /**
   * Triggers claim-service cleanup for all claim artifacts tied to one organization.
   */
  async cleanupClaimsArtifactsForOrganization(
    orgId: string,
    userContext: UserDomain.UserContext
  ): Promise<void> {
    this.logger.info({
      message: 'Triggering claim artifact cleanup for organization',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: { orgId }
    })

    await this.environment.dataService.deleteOrganizationClaimArtifacts(
      orgId,
      userContext.requestId,
      userContext.userId
    )

    this.logger.info({
      message: 'Triggered claim artifact cleanup for organization',
      requestId: userContext.requestId,
      userId: userContext.userId,
      metadata: { orgId }
    })
  }

  /**
   * Triggers claim-artifact cleanup once per unique deleted organization ID.
   */
  async cleanupClaimsArtifactsForDeletedOrganizations(
    deletedOrganizationIds: Iterable<string>,
    userContext: UserDomain.UserContext
  ): Promise<{ organizationsRequested: number }> {
    const orgIds = [...new Set(deletedOrganizationIds)]

    if (orgIds.length === 0) {
      return { organizationsRequested: 0 }
    }

    const cleanupResults = await this._cleanupClaimArtifactsInBatches(
      orgIds,
      userContext
    )

    const failedCleanupResults = cleanupResults.filter(
      (
        result
      ): result is { orgId: string; status: 'rejected'; reason: unknown } =>
        result.status === 'rejected'
    )

    if (failedCleanupResults.length > 0) {
      const failureDetails = failedCleanupResults
        .map(
          ({ orgId, reason }) =>
            `${orgId}: ${reason instanceof Error ? reason.message : String(reason)}`
        )
        .join('; ')

      throw new Error(
        `Failed to trigger claim artifact cleanup for one or more organizations: ${failureDetails}`
      )
    }

    return { organizationsRequested: orgIds.length }
  }

  /**
   * Cleans up organization IDs from contracts when the referenced organizations have been deleted.
   */
  async cleanupOrphanOrganizationReferencesInContracts(
    userContext: UserDomain.UserContext,
    deletedOrganizationIds?: Set<string>,
    dryRun = false
  ) {
    const result = await ESUtils.removeOrphanIds<ContractDomain.Contract>({
      dataService: this.environment.dataService,
      userContext,
      dryRun,
      from: {
        index: this.appConfigEntity.getEsIndex('truepay_contracts'),
        property: 'organization_ids',
        idProperty: 'id'
      },
      basedOn: {
        index: this.appConfigEntity.getEsIndex('organizations'),
        property: '_id'
      },
      pageSize: 500,
      parseSource: source => {
        const parsed =
          ContractDomain.validators.ContractSchema.safeParse(source)

        if (!parsed.success) {
          throw new Error('Invalid contract document')
        }

        return parsed.data
      },
      transformUpdatedSource: ({ source, validReferenceIds }) => {
        const shouldContractBeInactive =
          validReferenceIds.length === 0 && source.status === 'active'

        return {
          ...source,
          organization_ids: validReferenceIds,
          ...(shouldContractBeInactive && {
            status: 'inactive',
            status_updated_at: new Date().toISOString()
          })
        }
      },
      validateUpdatedSource: source =>
        ContractDomain.validators.ContractSchema.parse(source),
      onDocumentUpdated: ({
        sourceId,
        source,
        removedReferenceIds,
        updatedSource
      }) => {
        this.logger.info({
          message: 'Cleaned up stale organization IDs from contract',
          requestId: userContext.requestId,
          userId: userContext.userId,
          metadata: {
            contractId: sourceId,
            removedOrganizationIds: removedReferenceIds,
            newStatus: updatedSource.status ?? source.status
          }
        })
      },
      onOrphanReferenceIdsDetected: removedReferenceIds => {
        for (const removedReferenceId of removedReferenceIds) {
          deletedOrganizationIds?.add(removedReferenceId)
        }
      }
    })

    return result
  }

  /**
   * Cleans up organization IDs from email digest schedulers when the referenced organizations have been deleted.
   * Schedulers that lose all their organization references are set to error (consistent with the
   * delete-time path in removeOrganizationFromSchedulers) and next_send_date is cleared so they
   * do not pollute the scheduler sort order.
   */
  async cleanupOrphanOrganizationReferencesInEmailDigestSchedulers(
    userContext: UserDomain.UserContext,
    deletedOrganizationIds?: Set<string>,
    dryRun = false
  ) {
    const result =
      await ESUtils.removeOrphanIds<EmailDigestDomain.EmailDigestSchedulers>({
        dataService: this.environment.dataService,
        userContext,
        dryRun,
        from: {
          index: this.appConfigEntity.getEsIndex('email_digest_schedulers'),
          property: 'organization_ids',
          idProperty: 'id'
        },
        basedOn: {
          index: this.appConfigEntity.getEsIndex('organizations'),
          property: '_id'
        },
        pageSize: 500,
        parseSource: source => {
          const parsed =
            EmailDigestDomain.validators.EmailDigestSchedulersSchema.safeParse(
              source
            )

          if (!parsed.success) {
            throw new Error('Invalid email digest scheduler document')
          }

          return parsed.data
        },
        transformUpdatedSource: ({ source, validReferenceIds }) => {
          const shouldBeError =
            validReferenceIds.length === 0 && source.status !== 'error'

          const updated = {
            ...source,
            organization_ids: validReferenceIds,
            organization_names: undefined,
            ...(shouldBeError && {
              status: 'error' as const
            })
          }

          if (shouldHideEmailDigestSchedulerNextSendDate(updated)) {
            delete updated.next_send_date
          }

          return updated
        },
        validateUpdatedSource: source =>
          EmailDigestDomain.validators.EmailDigestSchedulersSchema.parse(
            source
          ),
        onDocumentUpdated: ({
          sourceId,
          source,
          removedReferenceIds,
          updatedSource
        }) => {
          this.logger.info({
            message:
              'Cleaned up stale organization IDs from email digest scheduler',
            requestId: userContext.requestId,
            userId: userContext.userId,
            metadata: {
              schedulerId: sourceId,
              removedOrganizationIds: removedReferenceIds,
              newStatus: updatedSource.status ?? source.status
            }
          })
        },
        onOrphanReferenceIdsDetected: removedReferenceIds => {
          for (const removedReferenceId of removedReferenceIds) {
            deletedOrganizationIds?.add(removedReferenceId)
          }
        }
      })

    return result
  }

  /**
   * Fixes legacy schedulers whose organization_ids field is missing, null, or an empty array
   * but whose status is not already 'error'.
   *
   * The schema describes empty/omitted organization_ids as "applies to all organizations", but
   * that is the API *input* contract only: the create/update path always hydrates empty input to
   * the full list of org IDs before persisting (see validateOrgId). A scheduler stored in ES with
   * no organization_ids is therefore always in a broken/legacy state, never a valid "all orgs"
   * scheduler.
   *
   * removeOrphanIds skips these documents because there are no IDs to diff against the orgs
   * index, so this method handles them with a single update-by-query call.
   */
  async fixLegacyEmptyOrgIdSchedulers(
    userContext: UserDomain.UserContext
  ): Promise<{ updated: number }> {
    const result = await this.environment.dataService.updateByQueryDocuments(
      this.appConfigEntity.getEsIndex('email_digest_schedulers'),
      {
        query: {
          bool: {
            must_not: [
              { term: { status: 'error' } },
              { exists: { field: 'organization_ids' } }
            ]
          }
        },
        script: {
          source: `
            ctx._source.status = params.errorStatus;
            ctx._source.remove(params.nextSendDateField);
          `,
          params: {
            errorStatus: 'error',
            nextSendDateField: 'next_send_date'
          }
        }
      },
      userContext.requestId,
      userContext.userId
    )

    if (result.updated > 0) {
      this.logger.info({
        message:
          'Fixed legacy schedulers with missing, null, or empty organization_ids',
        requestId: userContext.requestId,
        userId: userContext.userId,
        metadata: { updated: result.updated }
      })
    }

    return { updated: result.updated }
  }

  /**
   * Private Implementation
   */

  /**
   * Runs claim-artifact cleanup in bounded batches to avoid spiking downstream services.
   */
  private async _cleanupClaimArtifactsInBatches(
    orgIds: string[],
    userContext: UserDomain.UserContext
  ): Promise<Array<PromiseSettledResult<void> & { orgId: string }>> {
    const results: Array<PromiseSettledResult<void> & { orgId: string }> = []

    for (
      let index = 0;
      index < orgIds.length;
      index += this._claimArtifactCleanupBatchSize
    ) {
      const orgIdBatch = orgIds.slice(
        index,
        index + this._claimArtifactCleanupBatchSize
      )

      const batchResults = await Promise.allSettled(
        orgIdBatch.map(orgId =>
          this.cleanupClaimsArtifactsForOrganization(orgId, userContext)
        )
      )

      results.push(
        ...batchResults.map((result, batchIndex) => ({
          ...result,
          orgId: orgIdBatch[batchIndex]
        }))
      )
    }

    return results
  }
}

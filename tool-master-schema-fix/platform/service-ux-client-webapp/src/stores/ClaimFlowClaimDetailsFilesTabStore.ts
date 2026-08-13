import type { ColDef } from 'ag-grid-community'
import { action, computed, makeObservable, observable } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { ClaimsV2Domain } from '@/library-common-resources/validators/domains/ClaimsV2'
import { ClaimFlowV2ClaimFileEntity } from '@/src/entities/ClaimFlowV2ClaimFileEntity'
import { parseListParamsDateRangeTimestamps } from '@/src/libs/helpers/dates'
import { v2ListOrganizationIds } from '@/src/stores/ClaimFlowV2/v2GridOrganizationScope'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type BaseUrlState
} from './GridStore'

const TRANS_BASE = 'routes.claimFlow.2.claimDetails.tabs.files' as const
// TODO: Re-enable filter configs once the Files tab search/filter bug is fixed.
// const TRANS_FILTERS = `${TRANS_BASE}.filters` as const

// const Selectors = TestSelectors.webapp.ClaimFlowClaimDetailsFilesTabSelectors

export type ClaimFlowClaimDetailsFilesColumnId =
  | 'filename'
  | 'fileTypeLabel'
  | 'uploadedAt'
  | 'actions'

export type SortableClaimFlowClaimDetailsFilesColumn = Exclude<
  ClaimFlowClaimDetailsFilesColumnId,
  'actions'
>

export type ClaimFlowClaimDetailsFilesFilterKey =
  | 'filename'
  | 'type'
  | 'uploadedAt'

export type ClaimFlowClaimDetailsFileFetchResult =
  | {
      status: 'success'
      blob: Blob
      filename: string
    }
  | {
      status: 'error'
    }
  | {
      status: 'skipped'
    }

export interface ClaimFlowClaimDetailsFilesUrlState
  extends BaseUrlState<SortableClaimFlowClaimDetailsFilesColumn> {}

/**
 * Normalizes persisted date-range filter tokens into timestamp bounds.
 *
 * Delegates to `parseListParamsDateRangeTimestamps` in `dates.ts`, which owns the
 * canonical operator-colon-date token format (`gte:`, `lt:`, `lte:`). The timestamp
 * output is used to compare against `ClaimFlowV2ClaimFileEntity.uploadedAtSortValue`.
 */
function parseDateRangeFilterValues(values: readonly string[]): {
  startTimestamp: number | null
  endTimestampExclusive: number | null
} {
  return parseListParamsDateRangeTimestamps(values)
}

/**
 * Store for the claim-details "files" tab content.
 */
export class ClaimFlowClaimDetailsFilesTabStore extends BaseDataGridStore<
  ClaimFlowV2ClaimFileEntity,
  ClaimFlowClaimDetailsFilesColumnId,
  SortableClaimFlowClaimDetailsFilesColumn,
  ClaimFlowClaimDetailsFilesFilterKey,
  ClaimFlowClaimDetailsFilesUrlState
> {
  @observable private $claimId: string | null = null
  @observable private $hasLoaded = false
  @observable private $filesById = new Map<string, ClaimFlowV2ClaimFileEntity>()
  @observable private $processingFileIds = new Set<string>()

  constructor(rootStore: RootStore) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ClaimFlowV2ClaimFileEntity,
      ClaimFlowClaimDetailsFilesFilterKey,
      ClaimFlowClaimDetailsFilesUrlState
    > = {
      gridName: 'claimFlowClaimDetailsFiles',
      rowModelType: 'clientSide',
      filterPreferenceName: 'grid-filter-state-claim-flow-v2-claim-files',
      createColumnDefinitions: (): ColDef<ClaimFlowV2ClaimFileEntity>[] => [],
      filterConfigs: [],
      // TODO: Re-enable search once the Files tab search/filter bug is fixed.
      searchAriaLabel: t(`${TRANS_BASE}.toolbar.search.ariaLabel`),
      showSearch: false,
      showFilters: false,
      getRowId: params => params.data.id,
      customEmptyMessage: {
        title: t(`${TRANS_BASE}.empty.title`),
        description: t(`${TRANS_BASE}.empty.description`)
      }
    }

    super(rootStore, config)

    // TODO: Re-enable Files tab filters once filtering works reliably again.
    // this.setOptions({
    //   filterConfigs: this._createFilterConfigs()
    // })

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Loads the files tab state for the provided claim.
   *
   * Must await `init()` before mutating any state. `clearAllFilters()` (called
   * when switching claims) triggers a debounced `_saveState()` → API write. If
   * `init()` has not yet completed, that write executes while `$isInitializing`
   * is still false (init hasn't started yet from the AG Grid `onGridReady` callback
   * in `DataGrid.handlers.ts`), which causes it to overwrite the user's persisted
   * column/sort preferences with defaults.
   * `init()` is idempotent — concurrent calls from here and `handleGridReady`
   * coalesce onto the same promise and are safe.
   */
  async loadTab(claimId: string): Promise<void> {
    await this.init()

    if (!claimId) {
      this._resetFilesState()
      this.clearAllFilters()
      this.clearSearchInput()
      this.setClientSideSourceData([])
      this._setError(null)
      this.gridLoader.reset()
      return
    }

    const isNewClaim = this.$claimId !== claimId

    if (isNewClaim) {
      this.clearAllFilters()
      this.clearSearchInput()
    }

    if (
      this.$claimId === claimId &&
      this.$hasLoaded &&
      !this.gridLoader.isError
    ) {
      return
    }

    this.gridLoader.setIsLoading(true)
    this._setError(null)
    this._setClaimId(claimId)

    const requestedClaimId = claimId

    try {
      const files = await this.environment.claimsV2RestService.getClaimFiles(
        { id: claimId },
        v2ListOrganizationIds(this.rootStore)
      )

      if (this.$claimId !== requestedClaimId) {
        return
      }

      this._setFiles(files)
      this._setHasLoaded(true)
    } catch (error) {
      if (this.$claimId !== requestedClaimId) {
        return
      }

      const parsedError = new Error(getExceptionMessage(error))

      this._setFiles([])
      this._setHasLoaded(false)
      this._syncGridSourceData()
      this._setError(parsedError)
      this.gridLoader.setError(parsedError)
      return
    }

    this._syncGridSourceData()
  }

  /**
   * Fetches the selected file payload for browser-driven preview and download actions.
   */
  async fetchFile(
    fileId: string
  ): Promise<ClaimFlowClaimDetailsFileFetchResult> {
    const file = this.$filesById.get(fileId)

    if (!file) {
      return { status: 'skipped' }
    }

    try {
      const response = await this._withProcessingFile(fileId, () =>
        this._downloadFileBlob(file)
      )

      if (!response) {
        return { status: 'skipped' }
      }

      return {
        status: 'success',
        blob: response.blob,
        filename: response.filename
      }
    } catch (error) {
      this._logFileActionError('fetch', fileId, error)

      return { status: 'error' }
    }
  }

  /**
   * Returns whether the selected file currently has an in-flight action.
   */
  isProcessingFile(fileId: string): boolean {
    return this.$processingFileIds.has(fileId)
  }

  /**
   * Computed Properties
   */

  /**
   * Returns the files currently displayed in the grid.
   */
  @computed
  get files(): ClaimFlowV2ClaimFileEntity[] {
    return this.rowData ?? []
  }

  /**
   * Returns the currently loaded claim ID for the files tab.
   */
  @computed
  get claimId(): string | null {
    return this.$claimId
  }

  /**
   * Private Methods
   */

  /**
   * Supplies the already-loaded client-side rows to the data-grid base store.
   */
  protected async fetchRows(): Promise<{
    rows: ClaimFlowV2ClaimFileEntity[]
    totalRows: number
  }> {
    const rows = this.files

    return {
      rows,
      totalRows: rows.length
    }
  }

  /**
   * Formats the record-count label for filtered and unfiltered grid states.
   */
  protected override formatRecordCountLabel(
    count: number,
    isFiltered: boolean
  ): string {
    if (isFiltered) {
      return this.tPlural('components.dataGrid.recordCount.results', {
        count
      })
    }

    return this.tPlural(`${TRANS_BASE}.count`, {
      count
    })
  }

  /**
   * Applies the active filename, type, and uploaded-date filters to the file rows.
   */
  protected override filterClientSideRows(
    data: ClaimFlowV2ClaimFileEntity[]
  ): ClaimFlowV2ClaimFileEntity[] {
    let filteredData = data

    filteredData = this._filterBySelectedValues(
      filteredData,
      this.selectedFilters.filename,
      file => file.filename
    )
    filteredData = this._filterBySelectedValues(
      filteredData,
      this.selectedFilters.type,
      file => file.type
    )

    const uploadedAtRange = this.selectedFilters.uploadedAt

    if (uploadedAtRange && uploadedAtRange.length > 0) {
      const { startTimestamp, endTimestampExclusive } =
        parseDateRangeFilterValues(uploadedAtRange)

      filteredData = filteredData.filter(file => {
        if (
          startTimestamp !== null &&
          file.uploadedAtSortValue < startTimestamp
        ) {
          return false
        }

        if (
          endTimestampExclusive !== null &&
          file.uploadedAtSortValue >= endTimestampExclusive
        ) {
          return false
        }

        return true
      })
    }

    return filteredData
  }

  @action
  private _setClaimId(claimId: string): void {
    this.$claimId = claimId
  }

  @action
  private _setHasLoaded(hasLoaded: boolean): void {
    this.$hasLoaded = hasLoaded
  }

  @action
  private _setFiles(files: ClaimsV2Domain.ClaimsV2ClaimFilesGetResponse): void {
    this.$filesById = new Map(files.map(file => this._createFileEntry(file)))
  }

  @action
  private _addProcessingFileId(fileId: string): void {
    this.$processingFileIds = new Set(this.$processingFileIds).add(fileId)
  }

  @action
  private _removeProcessingFileId(fileId: string): void {
    const nextProcessingFileIds = new Set(this.$processingFileIds)

    nextProcessingFileIds.delete(fileId)
    this.$processingFileIds = nextProcessingFileIds
  }

  @action
  private _resetFilesState(): void {
    this.$claimId = null
    this.$hasLoaded = false
    this.$filesById = new Map()
    this.$processingFileIds = new Set()
  }

  /**
   * Rebuilds the grid source from the current file map using the store sort order.
   */
  private _syncGridSourceData(): void {
    this.setClientSideSourceData(this._getSortedFiles())
  }

  /**
   * Creates the entity-map entry for a single backend file payload.
   */
  private _createFileEntry(
    file: ClaimsV2Domain.ClaimsV2ClaimFile
  ): [string, ClaimFlowV2ClaimFileEntity] {
    return [
      file.id,
      ClaimFlowV2ClaimFileEntity.createEntity(file, { t: this.t })
    ]
  }

  /**
   * Returns files sorted newest-first, then by filename for a stable order.
   */
  private _getSortedFiles(): ClaimFlowV2ClaimFileEntity[] {
    return Array.from(this.$filesById.values()).sort((left, right) => {
      if (left.uploadedAtSortValue !== right.uploadedAtSortValue) {
        return right.uploadedAtSortValue - left.uploadedAtSortValue
      }

      return left.filename.localeCompare(right.filename)
    })
  }

  // TODO: Re-enable once the Files tab search/filter bug is fixed.
  // /**
  //  * Builds the data-grid filter definitions backed by the loaded client-side files.
  //  */
  // private _createFilterConfigs(): DataGridFilterConfig<ClaimFlowClaimDetailsFilesFilterKey>[] {
  //   return [
  //     {
  //       filterKey: 'filename',
  //       testIdKey: Selectors.fileNameFilterKey,
  //       lang: this._createFilterLanguage(`${TRANS_FILTERS}.fileName`),
  //       fetchOptions: async searchTerm =>
  //         this._buildDistinctOptions(
  //           this.clientSideSourceData.map(file => ({
  //             label: file.filename,
  //             value: file.filename
  //           })),
  //           searchTerm
  //         )
  //     },
  //     {
  //       filterKey: 'type',
  //       testIdKey: Selectors.fileTypeFilterKey,
  //       lang: this._createFilterLanguage(`${TRANS_FILTERS}.fileType`),
  //       fetchOptions: async searchTerm =>
  //         this._buildDistinctOptions(
  //           this.clientSideSourceData.map(file => ({
  //             label: file.fileTypeLabel,
  //             value: file.type
  //           })),
  //           searchTerm
  //         )
  //     },
  //     {
  //       filterKey: 'uploadedAt',
  //       filterType: 'dateRange',
  //       testIdKey: Selectors.dateUploadedFilterKey,
  //       lang: {
  //         placeholder: this.t(`${TRANS_FILTERS}.dateUploaded.placeholder`),
  //         selectedCountLabel: this.t(
  //           `${TRANS_FILTERS}.dateUploaded.selectedCountLabel`
  //         ),
  //         totalCountLabel: this.t(
  //           `${TRANS_FILTERS}.dateUploaded.totalCountLabel`
  //         ),
  //         activeFilterLabel: this.t(
  //           `${TRANS_FILTERS}.dateUploaded.activeFilterLabel`
  //         )
  //       }
  //     }
  //   ]
  // }

  // /**
  //  * Creates the shared localized labels for the filename and file-type filters.
  //  */
  // private _createFilterLanguage(
  //   basePath:
  //     | `${typeof TRANS_FILTERS}.fileName`
  //     | `${typeof TRANS_FILTERS}.fileType`
  // ) {
  //   return {
  //     placeholder: this.t(`${basePath}.placeholder`),
  //     selectedCountLabel: ({ count }: FilterLanguageContext) =>
  //       this.t(`${basePath}.selectedCountLabel`, { count }),
  //     totalCountLabel: ({ count }: FilterLanguageContext) =>
  //       this.tPlural(`${basePath}.totalCountLabel`, { count }),
  //     activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
  //       this.tPlural(`${basePath}.activeFilterLabel`, {
  //         count,
  //         first: firstLabel ?? ''
  //       })
  //   }
  // }

  // /**
  //  * De-duplicates filter options while applying the filter search term.
  //  */
  // private _buildDistinctOptions(
  //   options: Array<{ label: string; value: string }>,
  //   searchTerm: string
  // ): Array<{ label: string; value: string }> {
  //   const normalizedSearchTerm = searchTerm.trim().toLocaleLowerCase()
  //   const optionsByValue = new Map<string, { label: string; value: string }>()

  //   for (const option of options) {
  //     const matchesSearchTerm =
  //       normalizedSearchTerm.length === 0 ||
  //       option.label.toLocaleLowerCase().includes(normalizedSearchTerm)

  //     if (!matchesSearchTerm || optionsByValue.has(option.value)) {
  //       continue
  //     }

  //     optionsByValue.set(option.value, option)
  //   }

  //   return Array.from(optionsByValue.values()).sort((left, right) =>
  //     left.label.localeCompare(right.label)
  //   )
  // }

  /**
   * Applies a selected-values filter against a derived string property.
   */
  private _filterBySelectedValues(
    files: ClaimFlowV2ClaimFileEntity[],
    selectedValues: string[] | undefined,
    getValue: (file: ClaimFlowV2ClaimFileEntity) => string
  ): ClaimFlowV2ClaimFileEntity[] {
    if (!selectedValues || selectedValues.length === 0) {
      return files
    }

    return files.filter(file => selectedValues.includes(getValue(file)))
  }

  /**
   * Tracks a file as in-flight for the duration of an async file operation.
   */
  private async _withProcessingFile<T>(
    fileId: string,
    operation: () => Promise<T>
  ): Promise<T | null> {
    if (this.$processingFileIds.has(fileId)) {
      return null
    }

    this._addProcessingFileId(fileId)

    try {
      return await operation()
    } finally {
      this._removeProcessingFileId(fileId)
    }
  }

  /**
   * Requests the selected file blob for the current claim context.
   */
  private _downloadFileBlob(
    file: ClaimFlowV2ClaimFileEntity
  ): Promise<{ blob: Blob; filename: string }> {
    if (!this.$claimId) {
      throw new Error('Claim ID is required to download a file')
    }

    return this.environment.claimsV2RestService.downloadClaimFile(
      {
        id: this.$claimId,
        fileId: file.id
      },
      file.filename,
      v2ListOrganizationIds(this.rootStore)
    )
  }

  /**
   * Logs file-fetch failures with the active claim and file identifiers.
   */
  private _logFileActionError(
    actionName: 'fetch',
    fileId: string,
    error: unknown
  ): void {
    this.logger.error(`Failed to ${actionName} claim details file`, {
      claimId: this.$claimId,
      fileId,
      error: getExceptionMessage(error)
    })
  }
}

import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig
} from '@/src/stores/GridStore'
import type { RootStore } from '@/src/stores/RootStore'

type TestGridEntity = {
  id: string
}

type DataGridTestStoreConfig<TFilterKey extends string> = {
  filterConfigs: Array<DataGridFilterConfig<TFilterKey>>
  gridName?: string
  rowModelType?: 'clientSide' | 'serverSide'
  searchPlaceholder?: string
  searchAriaLabel?: string
  showSearch?: boolean
}

export class DataGridTestStore<
  TFilterKey extends string = string
> extends BaseDataGridStore<TestGridEntity, string, string, TFilterKey> {
  constructor(
    rootStore: RootStore,
    config: DataGridTestStoreConfig<TFilterKey>
  ) {
    const storeConfig: BaseDataGridStoreConfig<TestGridEntity, TFilterKey> = {
      gridName: config.gridName ?? 'test-grid',
      rowModelType: config.rowModelType ?? 'clientSide',
      filterConfigs: config.filterConfigs,
      searchPlaceholder: config.searchPlaceholder ?? 'Search',
      searchAriaLabel: config.searchAriaLabel ?? 'Search',
      showSearch: config.showSearch ?? false,
      createColumnDefinitions: () => [],
      getRowId: params => params.data.id,
      customEmptyMessage: {
        title: 'No rows'
      }
    }

    super(rootStore, storeConfig)
  }

  protected async fetchRows(
    _startRow: number,
    _pageSize: number
  ): Promise<{ rows: TestGridEntity[]; totalRows: number }> {
    return { rows: [], totalRows: 0 }
  }

  setFiltersLoaded(): void {
    this.filterLoader.setIsLoading(false)
  }

  setClientRows(rows: TestGridEntity[]): void {
    this.filterLoader.setIsLoading(false)
    this.setClientSideSourceData(rows)
  }

  setGridLoading(isLoading: boolean): void {
    this.gridLoader.setIsLoading(isLoading)
  }
}

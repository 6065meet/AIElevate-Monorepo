import type { ColDef } from 'ag-grid-community'
import type { AgGridReact } from 'ag-grid-react'
import { Menu as MenuIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { useDragAndDrop } from 'react-aria-components'
import { useListData } from 'react-stately'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicCheckbox,
  Button,
  GridList,
  GridListItem,
  Popover,
  PopoverDialog,
  PopoverTrigger
} from '@/service-design-system'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { cn } from '@/src/libs/utils'
import type {
  ColumnBehaviorConfig,
  TableStore
} from '@/src/stores/GridStore/types'
import styles from './ColumnVisibilityAndOrderMenu.module.css'

interface ColumnVisibilityAndOrderMenuProps<TEntity extends object> {
  gridRef: React.RefObject<AgGridReact<TEntity> | null>
  store: TableStore<TEntity>
  config: ColumnBehaviorConfig<TEntity>
}

// Safe: AG Grid types field/colId as plain strings, but these column
// definitions are built from TEntity fields, so the resolved id is a key of
// TEntity; that relationship cannot be recovered from AG Grid's types, hence
// the single cast shared by every caller.
function resolveColumnId<TEntity extends object>(
  colDef: ColDef<TEntity>
): keyof TEntity {
  return (colDef.field || colDef.colId) as keyof TEntity
}

const ColumnVisibilityAndOrderMenu = observer(
  <TEntity extends object>({
    gridRef,
    store,
    config
  }: ColumnVisibilityAndOrderMenuProps<TEntity>) => {
    const { t } = useTypedI18n()

    // Create list data for column management - include ALL columns, not just visible ones
    const list = useListData({
      initialItems: store.colDefsForMenu
        .map(colDef => {
          const columnId = resolveColumnId(colDef)

          return {
            id: `column-${String(columnId)}`, // Use stable unique ID
            columnId,
            colDef: colDef,
            isVisible: store.columnVisibility[columnId] ?? true
          }
        })
        .sort((a, b) => {
          // Sort by the complete column order, maintaining both visible and hidden columns
          const aIndex = store.allColumnOrder.indexOf(a.columnId)
          const bIndex = store.allColumnOrder.indexOf(b.columnId)

          if (aIndex === -1 && bIndex === -1) return 0 // Both not in order
          if (aIndex === -1) return 1 // a is not in order, put at end
          if (bIndex === -1) return -1 // b is not in order, put at end
          return aIndex - bIndex // Sort by complete order
        })
    })

    // Sync list data with store when store changes
    useEffect(() => {
      const newItems = store.colDefsForMenu
        .map((colDef, index) => {
          const columnId = resolveColumnId(colDef)

          return {
            id: `column-${index}-${String(columnId)}`, // Ensure unique IDs
            columnId: columnId,
            colDef: colDef,
            isVisible: store.columnVisibility[columnId] ?? true
          }
        })
        .sort((a, b) => {
          // Sort by the complete column order, maintaining both visible and hidden columns
          const aIndex = store.allColumnOrder.indexOf(a.columnId)
          const bIndex = store.allColumnOrder.indexOf(b.columnId)

          if (aIndex === -1 && bIndex === -1) return 0 // Both not in order
          if (aIndex === -1) return 1 // a is not in order, put at end
          if (bIndex === -1) return -1 // b is not in order, put at end
          return aIndex - bIndex // Sort by complete order
        })

      // Only update if the items have actually changed to avoid interfering with drag operations
      const currentItems = list.items.map(item => ({
        columnId: item.columnId,
        isVisible: item.isVisible
      }))
      const newItemsForComparison = newItems.map(item => ({
        columnId: item.columnId,
        isVisible: item.isVisible
      }))

      if (
        JSON.stringify(currentItems) !== JSON.stringify(newItemsForComparison)
      ) {
        // Clear and rebuild the list with new IDs
        list.remove(...list.items.map(item => item.id))
        list.append(...newItems)
      }
    }, [store.allColumnOrder, store.colDefsForMenu, store.columnVisibility])

    // Check if a column can be dragged
    const canDragColumn = (columnId?: keyof TEntity): boolean => {
      if (!columnId) {
        return false
      }

      return !config.fixedPositionColumns.includes(columnId)
    }

    // Set up drag and drop
    const { dragAndDropHooks } = useDragAndDrop({
      getItems: keys => {
        return [...keys]
          .filter(key => canDragColumn(list.getItem(key)?.columnId))
          .map(key => {
            const item = list.getItem(key)
            return { 'text/plain': String(item?.columnId || '') }
          })
      },
      getAllowedDropOperations: () => ['move'],
      onReorder(e) {
        const draggedKey = [...e.keys][0]
        const draggedItem = list.getItem(draggedKey)

        // Check if the dragged column can be moved
        if (!draggedItem || !canDragColumn(draggedItem.columnId)) {
          return
        }

        // Calculate the new order manually before updating the list
        // Include both visible and hidden columns to maintain their relative positions
        const allColumns = list.items.map(item => item.columnId)
        const draggedColumnId = draggedItem.columnId
        const targetItem = list.getItem(e.target.key)
        const targetColumnId = targetItem?.columnId

        if (!targetColumnId) return

        // Check if trying to drop before a protected column
        if (
          e.target.dropPosition === 'before' &&
          config.protectedColumns.includes(targetColumnId)
        ) {
          return // Don't allow dropping before protected columns
        }

        // Remove dragged column from current position
        const newColumnOrder = allColumns.filter(id => id !== draggedColumnId)

        // Find target index and insert based on drop position
        const targetIndex = newColumnOrder.indexOf(targetColumnId)
        if (e.target.dropPosition === 'before') {
          newColumnOrder.splice(targetIndex, 0, draggedColumnId)
        } else if (e.target.dropPosition === 'after') {
          newColumnOrder.splice(targetIndex + 1, 0, draggedColumnId)
        }

        // Update the store with the new complete column order (visible and hidden)
        store.updateColumnOrder(newColumnOrder)

        // Then update the list to match
        if (e.target.dropPosition === 'before') {
          list.moveBefore(e.target.key, e.keys)
        } else if (e.target.dropPosition === 'after') {
          list.moveAfter(e.target.key, e.keys)
        }
      }
    })

    const handleToggleColumnVisibility = (
      columnId: keyof TEntity,
      isVisible: boolean
    ) => {
      // Don't allow hiding required columns
      if (config.requiredColumns.includes(columnId)) return

      store.setColumnVisibility(columnId, isVisible)

      if (gridRef.current?.api) {
        // Use applyColumnState instead of setColumnsVisible for better compatibility with flex columns
        // This prevents issues where toggling visibility of flex columns causes layout problems
        // Use setTimeout to ensure this happens after AG Grid's initial flex calculation
        setTimeout(() => {
          if (gridRef.current?.api) {
            const currentColumnState = gridRef.current.api.getColumnState()
            const updatedState = currentColumnState.map(col => ({
              ...col,
              hide: col.colId === String(columnId) ? !isVisible : col.hide
            }))

            gridRef.current.api.applyColumnState({
              state: updatedState,
              applyOrder: true
            })
          }
        }, 0)
      }
    }

    const resetToDefaultColumns = () => {
      store.resetToDefaultColumns()

      if (gridRef.current?.api && config.defaultColumnVisibility) {
        // Apply the default column visibility using applyColumnState for better flex column support
        setTimeout(() => {
          if (gridRef.current?.api) {
            const columnState = store.allColumnOrder.map(colId => ({
              colId: String(colId),
              hide: !config.defaultColumnVisibility?.[colId]
            }))

            gridRef.current.api.applyColumnState({
              state: columnState,
              applyOrder: true
            })
          }
        }, 0)
      }
    }

    const columnIsRequired = (columnId: keyof TEntity): boolean => {
      return config.requiredColumns.includes(columnId)
    }

    const canHideColumn = (columnId: keyof TEntity): boolean => {
      return !columnIsRequired(columnId) && store.canHideColumn(columnId)
    }

    // Apply column visibility changes when the store's columnVisibility changes
    useEffect(() => {
      if (gridRef.current?.api) {
        // Apply the column order from the store using allColumnOrder to include both visible and hidden columns
        const columnState = store.allColumnOrder.map(colId => ({
          colId: String(colId),
          hide: !store.columnVisibility[colId]
        }))

        // Use a small delay to prevent conflicts with FancyDataTable's initial setup
        // and to ensure flex columns are handled properly (prevents columns from disappearing)
        setTimeout(() => {
          if (gridRef.current?.api) {
            gridRef.current.api.applyColumnState({
              state: columnState,
              applyOrder: true
            })
          }
        }, 10)
      }
    }, [store.columnVisibility, store.allColumnOrder, gridRef])

    return (
      <div className="w-full flex justify-end">
        <PopoverTrigger
          isOpen={store.columnMenuOpen}
          onOpenChange={isOpen => store.setColumnMenuOpen(isOpen)}
        >
          <Button variant="ghost" size="icon" iconBefore={<MenuIcon />}>
            {t('common.labels.columnSettings')}
          </Button>
          <Popover className="flex flex-col overflow-hidden" placement="left">
            <PopoverDialog className="flex-1 flex flex-col gap-4 overflow-hidden">
              <GridList
                aria-label={t('common.labels.columnSettings')}
                items={list.items}
                dragAndDropHooks={dragAndDropHooks}
                className="flex-1 screen:overflow-auto"
                testIdKey={
                  TestSelectors.webapp.ColumnVisibilityAndOrderMenuSelectors
                    .containerKey
                }
              >
                {item => {
                  const columnIdAsStr = String(item.columnId)
                  const colName =
                    item.colDef?.headerName ||
                    columnIdAsStr.charAt(0).toUpperCase() +
                      columnIdAsStr.slice(1)
                  const isRequired = columnIsRequired(item.columnId)
                  const canHideThisColumn = canHideColumn(item.columnId)
                  const isDraggable = canDragColumn(item.columnId)

                  return (
                    <GridListItem
                      key={item.id}
                      className={cn(
                        styles.columnItem,
                        'bg-gray-50 dark:bg-gray-800 rounded-md whitespace-nowrap'
                      )}
                      testIdKey={TestSelectors.helpers.formatTestIdKey(
                        TestSelectors.webapp
                          .ColumnVisibilityAndOrderMenuSelectors.itemKeyFormat,
                        { columnId: columnIdAsStr }
                      )}
                      data-is-draggable={isDraggable}
                      data-is-required={isRequired}
                      data-is-visible={store.columnVisibility[item.columnId]}
                      aria-label={`${colName} column - ${store.columnVisibility[item.columnId] ? 'visible' : 'hidden'}${isRequired ? ' (required)' : ''}${!isDraggable ? ' (fixed position)' : ''}`}
                      isDisabled={!isDraggable && !canHideThisColumn}
                    >
                      <div className="flex flex-row w-full pl-2 items-center">
                        <BasicCheckbox
                          className="flex-1 py-2 pr-2"
                          isSelected={store.columnVisibility[item.columnId]}
                          isDisabled={!canHideThisColumn}
                          onChange={isSelected =>
                            handleToggleColumnVisibility(
                              item.columnId,
                              isSelected
                            )
                          }
                        >
                          {colName}
                        </BasicCheckbox>
                      </div>
                    </GridListItem>
                  )
                }}
              </GridList>

              <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={resetToDefaultColumns}
                >
                  {t('common.labels.resetToDefault')}
                </Button>
              </div>
            </PopoverDialog>
          </Popover>
        </PopoverTrigger>
      </div>
    )
  }
)

export default ColumnVisibilityAndOrderMenu

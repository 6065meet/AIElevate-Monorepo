import { describe, expect, it } from 'vitest'
import {
  resolveFirstVisibleRowIndex,
  resolveScrollRestoreAction,
  type ScrollRestorationGridApi
} from './dataGridScrollRestoration'

const ROW_HEIGHT = 56

/**
 * A grid scrolled to `viewportTop`, with uniform rows and AG Grid's render
 * buffer extending `bufferRows` above and below the visible range. No cast
 * needed: ScrollRestorationGridApi is declared structurally.
 */
function gridApiAt({
  viewportTop,
  viewportHeight = 560,
  rowCount = 1000,
  bufferRows = 10,
  rowHeight = ROW_HEIGHT
}: {
  viewportTop: number
  viewportHeight?: number
  rowCount?: number
  bufferRows?: number
  rowHeight?: number
}): ScrollRestorationGridApi {
  const firstVisible = Math.floor(viewportTop / rowHeight)
  const lastVisible = Math.floor((viewportTop + viewportHeight) / rowHeight)

  return {
    getVerticalPixelRange: () => ({
      top: viewportTop,
      bottom: viewportTop + viewportHeight
    }),
    getFirstDisplayedRowIndex: () => Math.max(0, firstVisible - bufferRows),
    getLastDisplayedRowIndex: () =>
      Math.min(rowCount - 1, lastVisible + bufferRows),
    getDisplayedRowAtIndex: index =>
      index >= 0 && index < rowCount
        ? { rowTop: index * rowHeight, rowHeight }
        : undefined
  }
}

describe('resolveFirstVisibleRowIndex', () => {
  it('returns the row at the top of the viewport, not the first buffered row', () => {
    // Scrolled so row 40 sits exactly at the top. AG Grid renders from row 30
    // because of the buffer, and returning 30 would restore ten rows too high.
    const api = gridApiAt({ viewportTop: 40 * ROW_HEIGHT })

    expect(api.getFirstDisplayedRowIndex()).toBe(30)
    expect(resolveFirstVisibleRowIndex(api)).toBe(40)
  })

  it('returns the partially visible row rather than the one scrolled past', () => {
    // Two thirds of the way through row 40: row 40 is still the first row the
    // user can see, so that is what should come back.
    const api = gridApiAt({ viewportTop: 40 * ROW_HEIGHT + 40 })

    expect(resolveFirstVisibleRowIndex(api)).toBe(40)
  })

  it('returns the next row when the previous one is exactly scrolled off', () => {
    const api = gridApiAt({ viewportTop: 41 * ROW_HEIGHT })

    expect(resolveFirstVisibleRowIndex(api)).toBe(41)
  })

  it('short-circuits to 0 at the top of the grid', () => {
    expect(resolveFirstVisibleRowIndex(gridApiAt({ viewportTop: 0 }))).toBe(0)
  })

  it('handles rows of differing heights', () => {
    // Rows 0-2 are 100px, everything after is 20px. Viewport top at 310 falls
    // inside row 3 (300-320).
    const heights = [100, 100, 100]
    const api: ScrollRestorationGridApi = {
      getVerticalPixelRange: () => ({ top: 310, bottom: 610 }),
      getFirstDisplayedRowIndex: () => 0,
      getLastDisplayedRowIndex: () => 20,
      getDisplayedRowAtIndex: index => {
        const rowHeight = heights[index] ?? 20
        const rowTop = heights
          .slice(0, index)
          .reduce((total, height) => total + height, 0)
        const trailingRows = Math.max(0, index - heights.length)

        return { rowTop: rowTop + trailingRows * 20, rowHeight }
      }
    }

    expect(resolveFirstVisibleRowIndex(api)).toBe(3)
  })

  it('returns null when nothing is rendered yet', () => {
    const api: ScrollRestorationGridApi = {
      getVerticalPixelRange: () => ({ top: 500, bottom: 1060 }),
      getFirstDisplayedRowIndex: () => -1,
      getLastDisplayedRowIndex: () => -1,
      getDisplayedRowAtIndex: () => undefined
    }

    expect(resolveFirstVisibleRowIndex(api)).toBeNull()
  })

  it('returns null when row positions have not been measured', () => {
    const api: ScrollRestorationGridApi = {
      getVerticalPixelRange: () => ({ top: 500, bottom: 1060 }),
      getFirstDisplayedRowIndex: () => 0,
      getLastDisplayedRowIndex: () => 20,
      // Stub rows in a server-side grid have no resolved position yet.
      getDisplayedRowAtIndex: () => ({ rowTop: null, rowHeight: null })
    }

    expect(resolveFirstVisibleRowIndex(api)).toBeNull()
  })
})

describe('resolveScrollRestoreAction', () => {
  it('restores when the row exists', () => {
    expect(resolveScrollRestoreAction(40, 1000)).toEqual({
      type: 'restore',
      rowIndex: 40
    })
  })

  // The bug this whole distinction exists for. A grid rebuilding after
  // navigation emits its own bodyScroll events at row 0 before its rows
  // arrive; if that counted as the user scrolling, it would overwrite the
  // position with 0 and the restore would silently never happen. 'wait' is
  // what keeps scroll capture switched off until the rows are actually there.
  it('waits — not settles — while the row count has not caught up', () => {
    expect(resolveScrollRestoreAction(40, 0)).toEqual({ type: 'wait' })
    expect(resolveScrollRestoreAction(40, 20)).toEqual({ type: 'wait' })
    expect(resolveScrollRestoreAction(40, 40)).toEqual({ type: 'wait' })
    // One more row and it is reachable.
    expect(resolveScrollRestoreAction(40, 41)).toEqual({
      type: 'restore',
      rowIndex: 40
    })
  })

  // A view the user has never scrolled — including one they've just filtered
  // into — settles immediately so scroll capture can start, without waiting
  // on a row count it has no interest in.
  it('settles when this view has nothing remembered', () => {
    expect(resolveScrollRestoreAction(null, 1000)).toEqual({ type: 'settle' })
    expect(resolveScrollRestoreAction(null, 0)).toEqual({ type: 'settle' })
  })

  it('settles rather than making a redundant scroll to the top', () => {
    expect(resolveScrollRestoreAction(0, 1000)).toEqual({ type: 'settle' })
  })
})

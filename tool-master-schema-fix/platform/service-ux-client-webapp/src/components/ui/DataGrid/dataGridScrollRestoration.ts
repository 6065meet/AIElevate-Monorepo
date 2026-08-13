/**
 * Helpers for remembering where a grid was scrolled to and putting it back
 * when the user returns to the same data.
 *
 * Scroll position is remembered as a **row index**, not a pixel offset, for
 * three reasons:
 *
 * - AG Grid exposes no public setter for raw scroll pixels — only
 *   `ensureIndexVisible`, which is index-based.
 * - Row height is not fixed. It comes from the theme and flips between
 *   comfortable and compact when the grid is shorter than
 *   COMPACT_ROWS_HEIGHT_THRESHOLD, so the same pixel offset means a different
 *   row depending on the viewport. A row index means the same thing either way.
 * - `ensureIndexVisible` re-runs itself when the target row is still an
 *   unloaded server-side stub (it listens for `modelUpdated` and retries), so
 *   restoring by index survives the block not having arrived yet.
 *
 * The cost is precision: the grid comes back aligned to a row boundary rather
 * than to the exact pixel, so a partially-scrolled row snaps to the top.
 */

/**
 * The parts of AG Grid's api this module needs. Declared structurally so
 * `GridApi` satisfies it without a cast, and so tests can supply a plain
 * object instead of mocking the full api.
 */
export interface ScrollRestorationGridApi {
  getVerticalPixelRange(): { top: number; bottom: number }
  getFirstDisplayedRowIndex(): number
  getLastDisplayedRowIndex(): number
  getDisplayedRowAtIndex(
    index: number
  ): { rowTop?: number | null; rowHeight?: number | null } | undefined
}

/**
 * Resolves the index of the first row actually visible at the top of the
 * viewport.
 *
 * `getFirstDisplayedRowIndex()` is not that index: it returns the first
 * *rendered* row, which AG Grid extends above the viewport by `rowBuffer`
 * rows (`firstRenderedRow = getRowIndexAtPixel(bodyTop - bufferPixels)`), so
 * using it directly restores the grid roughly ten rows too high. This walks
 * forward from there to the first row whose bottom edge falls below the
 * viewport top.
 *
 * Returns null when the geometry isn't available yet (no rows rendered, or
 * row positions not yet measured), in which case there is nothing to remember.
 */
export function resolveFirstVisibleRowIndex(
  api: ScrollRestorationGridApi
): number | null {
  const viewportTop = api.getVerticalPixelRange().top
  const firstRenderedIndex = api.getFirstDisplayedRowIndex()
  const lastRenderedIndex = api.getLastDisplayedRowIndex()

  if (firstRenderedIndex < 0 || lastRenderedIndex < firstRenderedIndex) {
    return null
  }

  // Scrolled to the very top: nothing to restore, and this is the common case
  // so it is worth short-circuiting before touching row geometry.
  if (viewportTop <= 0) {
    return 0
  }

  for (let index = firstRenderedIndex; index <= lastRenderedIndex; index++) {
    const rowNode = api.getDisplayedRowAtIndex(index)
    const rowTop = rowNode?.rowTop

    if (rowTop === null || rowTop === undefined) {
      continue
    }

    // The first row whose bottom edge is past the viewport top is the first
    // one the user can actually see.
    if (rowTop + (rowNode?.rowHeight ?? 0) > viewportTop) {
      return index
    }
  }

  return null
}

/**
 * What a mounting grid should do about the remembered position.
 *
 * `wait` is the one that matters and the one whose absence broke this feature
 * in a real browser: a remounting grid emits its own `bodyScroll` events at
 * the top of the list while it rebuilds, well before its rows exist. Those are
 * not the user scrolling. Until the restore has either happened or been ruled
 * out, scroll capture has to stay off, or the grid overwrites the very
 * position it came back to restore — with row 0, which then looks like
 * nothing worth restoring.
 */
export type ScrollRestoreAction =
  /** Put the grid back to this row, then start capturing again. */
  | { type: 'restore'; rowIndex: number }
  /** Nothing to put back; the user owns the scroll position from here. */
  | { type: 'settle' }
  /** A position is waiting on rows that haven't arrived — keep capture off. */
  | { type: 'wait' }

/**
 * Decides what to do about the row remembered for the view currently on
 * screen. The "same data" test has already happened by this point — the
 * caller looks the row up by view signature, so a different view simply
 * arrives here with null.
 *
 * Row 0 settles rather than restoring: putting the grid back to the top is
 * indistinguishable from leaving it there, so it only costs a scroll call.
 */
export function resolveScrollRestoreAction(
  rememberedRowIndex: number | null,
  totalRowCount: number
): ScrollRestoreAction {
  if (rememberedRowIndex === null || rememberedRowIndex <= 0) {
    return { type: 'settle' }
  }

  // The grid can't reach that row yet. For a server-side grid this is simply
  // "the first block hasn't resolved", so wait for the count to climb rather
  // than giving up — and keep capture off in the meantime.
  if (rememberedRowIndex >= totalRowCount) {
    return { type: 'wait' }
  }

  return { type: 'restore', rowIndex: rememberedRowIndex }
}

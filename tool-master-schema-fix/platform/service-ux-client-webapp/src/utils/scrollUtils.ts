/**
 * Scrolls an element to the top of its nearest scrollable ancestor.
 *
 * Using getComputedStyle to locate the scroll container guarantees we always
 * target the right element (e.g. DrawerContent) regardless of intermediate
 * wrapper divs or how `overflow` is applied (e.g. via Tailwind responsive
 * variants like `screen:overflow-auto`).
 *
 * Falls back to the native scrollIntoView API when no scrollable ancestor is
 * found (e.g. in tests or when the element is not yet in the DOM).
 */
export function scrollElementIntoContainerView(el: HTMLElement | null): void {
  if (!el) return
  let parent = el.parentElement
  while (parent) {
    const style =
      typeof window !== 'undefined'
        ? window.getComputedStyle(parent)
        : { overflow: '', overflowY: '' }
    const { overflow, overflowY } = style
    if (/auto|scroll/.test(overflow) || /auto|scroll/.test(overflowY)) {
      const offsetTop =
        el.getBoundingClientRect().top -
        parent.getBoundingClientRect().top +
        parent.scrollTop
      parent.scrollTo({ top: offsetTop, behavior: 'smooth' })
      return
    }
    parent = parent.parentElement
  }
  // Fallback: let the browser pick the scroll container.
  // Guard against JSDOM / non-browser environments where scrollIntoView may be undefined.
  if (typeof el.scrollIntoView === 'function') {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

export function isElementDisabled($el: JQuery<HTMLElement>): boolean {
  return (
    $el.attr('disabled') !== undefined ||
    $el.prop('disabled') === true ||
    $el.attr('readonly') !== undefined ||
    $el.prop('readonly') === true ||
    $el.attr('aria-disabled') === 'true' ||
    $el.attr('aria-readonly') === 'true' ||
    $el.attr('data-disabled') === 'true' ||
    $el.attr('data-readonly') === 'true' ||
    $el.data('aria-disabled') === true ||
    $el.data('aria-readonly') === true
  )
}

export function isElementEnabled($el: JQuery<HTMLElement>): boolean {
  return !isElementDisabled($el)
}

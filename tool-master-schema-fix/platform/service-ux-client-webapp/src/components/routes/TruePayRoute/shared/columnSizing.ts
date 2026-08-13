/**
 * Default column widths for the True Pay grids, one table per grid.
 *
 * Every column in these grids takes its size from here — no bare numbers in
 * the column definitions — so the widths can be reviewed against design in one
 * place.
 *
 * How to apply an entry:
 *
 * - Content-sized columns get `width: TABLE.column`. No `minWidth`: they keep
 *   the grid-wide `minWidth: 100` from `BaseDataGridStore`'s `defaultColDef`,
 *   so the user can drag them down to their content. A header may ellipsise
 *   once shrunk — that is the user's call, and the alternative (pinning
 *   `minWidth` to the default) stops long labels like "Contracted Rate" from
 *   ever being narrowed.
 * - The one or two "absorber" columns per grid — the ones design draws widest,
 *   which soak up leftover width — keep `flex` and take `minWidth: TABLE.column`
 *   instead. A flex column ignores `width`, so `minWidth` is the only way to
 *   set its default, and without one it collapses to 100 whenever the grid
 *   overflows (which these grids do at any normal viewport). That floor is a
 *   consequence of using flex, not a deliberate restriction.
 *
 * Picking a value: take the larger of what the header needs and what the cell
 * content needs, then leave a little slack.
 *
 * Header cost is not just the label. A header cell spends 32px of padding, a
 * 28px kebab slot (reserved even while hidden so hover doesn't reflow it) and,
 * when sortable, a further 28px sort-indicator slot that `unSortIcon` keeps
 * reserved whether or not the column is sorted — 88px sortable, 60px not. The
 * three info-icon columns spend ~120px, because `DataGridColumnHeaderWithInfo`
 * adds the icon and its padding. Design mocks show none of this chrome, so
 * their widths run narrower than anything that can ship; where a design width
 * is quoted below it is for reference, not a target.
 *
 * Measure clipping on the *innermost* text element, not `.ag-header-cell-text`:
 * the info-icon headers ellipsise an inner `<span class="truncate">` that
 * `.ag-header-cell-text` hugs, so that node never reports overflow.
 */

/** Shared by all four grids that show a "Plan" / "Plan Type" column. */
export const PLAN_COLUMN_WIDTH = 140

/**
 * The two Standard Charges grids (All Standard Charges, and the Standard
 * Charges tab on a contract) share a column set, so they share a table.
 *
 * Only the first handful show without scrolling; the rest are reached by
 * scrolling right and several have long two-word headers.
 */
export const STANDARD_CHARGE_COLUMN_WIDTHS = {
  /** design 119px */
  codeType: 160,
  /** design 76-81px; codes measure ~74px */
  code: 130,
  /** design 129px; info icon; values ~101px */
  contractedRate: 220,
  /** design 141px; info icon; values ~101px */
  estimatedAmount: 235,
  /** design 61-66px */
  plan: PLAN_COLUMN_WIDTH,
  /** absorber (flex) — design 311-506px */
  description: 200,
  /** "Negotiated Algorithm" in design at 295px */
  methodology: 200,
  grossCharge: 175,
  discountedCash: 195,
  minimumCharge: 195,
  maximumCharge: 200,
  /** header reads "Contract" */
  contract: 150,
  setting: 140,
  /** "Standard Charge %" — info icon pushes the requirement to 232px */
  standardChargePercentage: 245,
  standardChargeAlgorithm: 220,
  drugUnitOfMeasurement: 160,
  drugTypeOfMeasurement: 200,
  additionalGenericNotes: 220,
  additionalPayerNotes: 200,
  modifiers: 150
} as const

/** Contracts grid. */
export const CONTRACT_COLUMN_WIDTHS = {
  /** absorber (flex) — design 286px; longest names measure ~302px */
  name: 310,
  /** design 287px; at 200px "United Healthcare" ellipsised */
  payer: 280,
  /** design 203px */
  organizations: 200,
  /** design 115px */
  effectiveDateStart: 190,
  /** design 110px */
  effectiveDateEnd: 150,
  /** design 140px; the status pill measures ~97px */
  status: 140
} as const

/** Modifiers tab on a contract. */
export const MODIFIER_COLUMN_WIDTHS = {
  /** absorber (flex) — header reads "Modifier"; design 393px */
  description: 280,
  /** design 116px; codes measure ~49px */
  code: 175,
  /** design 128px; non-sortable, so no sort-indicator slot */
  licenseNumber: 180,
  plan: PLAN_COLUMN_WIDTH,
  /** absorber (flex) — header reads "Description"; design 438px */
  payerDescription: 280
} as const

/** Provisions tab on a contract. */
export const PROVISION_COLUMN_WIDTHS = {
  /**
   * absorber (flex) — header reads "Provision"; design 1141px, i.e. design
   * wants this column to take everything that is going.
   */
  description: 250,
  /**
   * Design draws this at ~65px, narrow enough that "PPO" wraps to two lines in
   * the mock, so it is not a width to copy.
   */
  plan: PLAN_COLUMN_WIDTH
} as const

/** Payers grid. */
export const PAYER_COLUMN_WIDTHS = {
  /**
   * design 201px, but our cell pairs the name with a larger icon and needs
   * ~242px.
   */
  name: 250,
  /**
   * absorber (flex) — design 762px. Design keeps Payer narrow and lets this
   * column take the leftover width; it sits left of the not-yet-built
   * Contracts/Policies columns.
   */
  externalPayerId: 200
} as const

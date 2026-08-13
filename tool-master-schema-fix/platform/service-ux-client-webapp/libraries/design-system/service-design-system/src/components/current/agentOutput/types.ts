/**
 * Minimal, design-system-owned data contract for the AgentOutput components.
 *
 * This mirrors the structural shape produced by a consumer's agent-output
 * schema, but is owned here so the components carry no dependency on any
 * platform schema package. Consumers pass their (richer) objects straight
 * through — extra fields are ignored.
 */

export interface AgentOutputDetailRow {
  /** Row label (e.g., Denial Type, Root Cause). */
  label: string
  /** Row value. */
  value: string
  /** Optional status indicator for the row (e.g., supported, insufficient). */
  status?: string | null
  /** Optional URL for an external-source row. */
  link?: string | null
  /** Optional display label for the row link. */
  link_label?: string | null
}

export interface AgentOutputEvidenceItem {
  /** Human-readable name of the source (e.g., policy name, note title). */
  source_name: string
  /** Quotable excerpt of the evidence. */
  text: string
  /** URL to the external source, when available. */
  link?: string | null
  /** Display label for the external-source link, when available. */
  link_label?: string | null
}

export interface AgentOutputRecommendationArgumentsData {
  /** Key points arguing for the recommendation (displayed as "For"). */
  supports: string[]
  /** Key points arguing against the recommendation (displayed as "Against"). */
  against: string[]
}

export interface AgentOutputData {
  /** Prose analysis written by the agent for this output. */
  analysis: string
  /** Generic label/value detail rows rendered in the agent output. */
  details: AgentOutputDetailRow[]
  /** Key points arguing for and against the recommendation. */
  recommendation_arguments: AgentOutputRecommendationArgumentsData
  /** Citeable evidence items backing this output's findings. */
  evidence: AgentOutputEvidenceItem[]
}

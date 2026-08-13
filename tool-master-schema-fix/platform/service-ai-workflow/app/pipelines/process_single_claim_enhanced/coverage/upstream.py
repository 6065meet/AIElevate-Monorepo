"""Helpers for consuming upstream master-schema policy enrichment.

These helpers adapt the compact ``policy_bot_enrichment`` payload stored on the
master-schema claim document into a downstream-friendly form for enhanced
coverage analysis.
"""

from __future__ import annotations

from typing import Any


def build_enrichment_lookup(
    policy_bot_enrichment: list[dict[str, Any]] | None,
) -> dict[str, dict[str, Any]]:
    """Index upstream enrichment by line reference ID."""
    lookup: dict[str, dict[str, Any]] = {}
    for entry in policy_bot_enrichment or []:
        if not isinstance(entry, dict):
            continue
        reference_id = str(entry.get("line_reference_id") or "").strip()
        if reference_id:
            lookup[reference_id] = entry
    return lookup


def normalize_relevant_policies(
    enrichment_entry: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    """Normalize compact upstream policies into downstream candidate shape.

    The upstream payload intentionally stores shortlist metadata rather than the
    full PolicyBot policy document. This helper preserves the stable policy ID
    and line/plan context so downstream code can resolve full details only for
    that shortlisted set.
    """
    if not enrichment_entry:
        return []

    plan = enrichment_entry.get("plan") or {}
    payer = enrichment_entry.get("payer") or {}
    normalized: list[dict[str, Any]] = []
    for policy in enrichment_entry.get("relevant_policies") or []:
        if not isinstance(policy, dict):
            continue
        policy_id = policy.get("id") or policy.get("policy_id")
        if not policy_id:
            continue
        normalized.append(
            {
                "id": policy_id,
                "policy_id": policy_id,
                "name": policy.get("title") or policy.get("name"),
                "policy_name": policy.get("title") or policy.get("name"),
                "score": policy.get("score"),
                "type": policy.get("type"),
                "description": policy.get("description"),
                "date_effective": policy.get("date_active"),
                "effective_date": policy.get("date_active"),
                "date_expiration": None,
                "termination_date": None,
                "plan_id": plan.get("id"),
                "plan_name": plan.get("name"),
                "payer_id": payer.get("id"),
                "payer_name": payer.get("name"),
            }
        )
    return normalized


def build_line_context(
    enrichment_entry: dict[str, Any] | None,
) -> dict[str, Any]:
    """Return compact payer and plan context for a line enrichment entry."""
    if not enrichment_entry:
        return {}
    return {
        "plan_id": ((enrichment_entry.get("plan") or {}).get("id")),
        "plan_name": ((enrichment_entry.get("plan") or {}).get("name")),
        "payer_id": ((enrichment_entry.get("payer") or {}).get("id")),
        "payer_name": ((enrichment_entry.get("payer") or {}).get("name")),
        "raw_cpt": enrichment_entry.get("cpt"),
    }

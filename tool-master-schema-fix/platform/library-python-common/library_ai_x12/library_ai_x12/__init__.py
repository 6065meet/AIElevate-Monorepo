"""library_ai_x12 — X12 healthcare EDI parsing and generation.

Organized by transaction set: ``x835`` (Remittance Advice) today, with ``x837``
(Claim) to follow. Each transaction set has ``parse`` (EDI -> dicts) and, later,
``build`` (dicts -> EDI) subpackages.
"""

from library_ai_x12.x835.parse import parse_835

__all__ = ["parse_835"]

# ICD-10 in Elasticsearch for Denial Analysis
Production Design Note: 3-index model (Codes / Notes / Rules)

> This document describes a **proposed** Elasticsearch storage design for ICD‑10‑CM to support a denial recommendation system. It explains the three indices, how denial analysis uses them, how they map to medical coding workflows, and why this design can be preferable to a single-index approach.

---

## 1) Why three indices exist (in one sentence each)

- **Codes index**: the authoritative *“does this code exist and what is it?”* store.
- **Notes index**: the authoritative *“what coding instructions apply here?”* store.
- **Rules index**: the derived *“make denial checks fast and deterministic”* store.

This separation mirrors how coders work:
- Coders confirm the **code** in the **Tabular** (and structure/hierarchy).
- Coders apply **instructional notes** (Excludes, Code first, Use additional code, etc.).
- Coders follow “if/then” logic patterns repeatedly (which is what we materialize as **rules**) so your denial engine doesn’t have to re-interpret raw text every time.

---

## 2) The three indices in detail

### A) `icd10_codes_*` — **Codes index**
**Purpose in denial analysis**
- Validate that a code is real for the correct fiscal year (FY).
- Get structural facts required for format checks and specificity checks.
- Provide hierarchy traversal (category → subcategory → code) for “underspecified/truncated” detection.

**How it corresponds to medical coding**
- Closest to the **Tabular List** “numerical code list” view:
  - code existence
  - chapter/category/subcategory
  - laterality/encounter placeholders (as structured metadata when available)
  - parent-child relationships

**What it contains (typical fields)**
- `code` (keyword): e.g., `S43.50XA`
- `short_desc`, `long_desc` (text/keyword dual as needed)
- `chapter`, `chapter_range` (keyword)
- `category3` (keyword): first 3 chars (e.g., `S43`)
- `parent_code` (keyword): direct parent for hierarchy navigation
- `is_billable` (boolean) / `is_header` (boolean)
- `min_chars`, `max_chars` (int): structural length expectations if you compute them
- `effective_fy`, `effective_start`, `effective_end` (keyword/date)
- Optional: `code_family_prefixes` to enable prefix lookups (e.g., `S43.5`)

**Common denial checks powered by `codes`**
- Invalid code (doesn’t exist)
- Wrong FY
- Truncated / under-specified (billable subcodes exist but claim used a parent)
- Basic code family checks (e.g., all injury codes under `S`/`T`)

### B) `icd10_notes_*` — **Notes index**
**Purpose in denial analysis**
- Fetch instructional context for explainability: “why do we think this is wrong?”
- Provide the underlying source text that justifies sequencing/exclusion/additional-code recommendations.
- Serve as the “human readable” layer for audit and coder review.

**How it corresponds to medical coding**
- Mirrors ICD-10’s **instructional notations** in the Tabular:
  - **Includes**
  - **Excludes1 / Excludes2**
  - **Code first**
  - **Use additional code**
  - **Code also**
  - other headings/notes that guide coding decisions

**What it contains (typical fields)**
- `note_id` (keyword): stable ID (e.g., hash of FY + anchor + note text)
- `note_type` (keyword): `excludes1`, `excludes2`, `code_first`, `use_additional_code`, `code_also`, `includes`, etc.
- `anchor_code` (keyword): code or heading the note “lives under” (e.g., `A40`, `S43`)
- `applies_to` (keyword): the scope (often same as anchor, or a range like `S43.-`)
- `targets` (array): structured targets if parsed:
  - `target_code`, `target_range_start`, `target_range_end`
- `note_text` (text): the human-readable instruction
- `source` metadata: FY, release artifact, parse timestamp

**Common denial checks powered by `notes`**
- Excludes1/Excludes2 validation warnings with justification text
- Sequencing (Code first / Use additional code) explainability
- “Why do we require another code?” guidance surfaced to reviewers

### C) `icd10_rules_*` — **Rules index**
**Purpose in denial analysis**
- Convert “notes + structure” into **fast deterministic lookups**.
- Avoid re-parsing and re-interpreting instruction text at runtime.
- Provide the “engine-ready” representation for scoring and recommendations.

**How it corresponds to medical coding**
- Represents the **repeatable decision logic** coders apply every day, e.g.:
  - “Category S43 requires a 7th character”
  - “If code has Code first requirement, ensure prerequisite code is present and ordered first”
  - “Excludes1 conflicts should be flagged for review”
  - “Use additional code means companion codes required”

**What it contains (typical rule documents)**
You can choose one doc type per rule family, or “edge” docs. Common examples:

1) **Seventh character requirement**
- `rule_type`: `requires_7th_char`
- `category3`: `S43`
- `requires_7th`: true
- `allowed_7th`: [`A`, `D`, `S`, ...] (if available)
- `requires_placeholder_x`: true
- `min_base_chars_before_7th`: 6

2) **Exclusion edges**
- `rule_type`: `exclusion`
- `exclusion_kind`: `excludes1` or `excludes2`
- `from_scope`: `F45.8` (or range)
- `to_code_or_range`: `G47.63`
- `severity`: `hard` (Excludes1) vs `soft` (Excludes2)
- `note_id`: pointer back to the note text

3) **Sequencing edges**
- `rule_type`: `sequencing`
- `sequencing_kind`: `code_first` / `use_additional_code` / `code_also`
- `before_required`: list of codes/ranges that must come before
- `after_code`: the code that cannot appear first (or that requires companions)
- `note_id`: pointer back to justification text

4) **Specificity map**
- `rule_type`: `specificity`
- `code`: `E11.9`
- `more_specific_exists`: true
- `more_specific_prefix`: `E11.`
- Optional: curated hints on commonly-missed subcodes

**Common denial checks powered by `rules`**
- Missing 7th character / missing placeholder `X`
- Excludes1 conflict flagging
- Sequencing violations (order or missing prerequisite codes)
- Missing required companion code (Use additional code)
- Under-specified warning (payer may reject)

---

## 3) How denial analysis uses the three indices (runtime flow)

Below is a practical flow for a denial recommendation engine:

### Step 0 — Choose the right FY dataset
- Determine FY from Date of Service (DOS).
- Route queries to `icd10_*_fy{FY}` indices (or use `*_current` aliases if you pin “current” per DOS policy).

### Step 1 — Validate the code (Codes index)
For each ICD-10 on the claim:
- **Existence check**: `codes` index must contain the exact code.
- **Format/specificity pre-check**: use structural fields (or prefix traversal) to detect “truncated” or “header” usage.

### Step 2 — Apply deterministic rule checks (Rules index)
For each code (and combinations across codes):
- 7th character rules (injuries)
- sequencing edges
- exclusion edges
- “use additional code” requirements
- specificity hints

This step outputs:
- **recommended action**: deny / flag / warn
- **required fix**: add X, add 7th char, reorder, add companion code, choose specific code, etc.
- **rule references** (rule IDs, note IDs)

### Step 3 — Generate explainability (Notes index)
For each triggered rule:
- fetch the `note_text` from `notes` using `note_id`
- attach it to the denial recommendation to make it defensible to coders/auditors

**Key point:** `rules` make decisions fast; `notes` make decisions explainable; `codes` make decisions valid and FY-correct.

---

## 4) Example walkthrough (end-to-end)

### Claim scenario (simplified)
Date of service implies FY2026 dataset.

The claim includes these ICD-10 codes:
1. `S43.50A`  (sprain of unspecified acromioclavicular joint, initial encounter — but **missing placeholder X**)
2. `E11.9`    (Type 2 diabetes mellitus without complications — potentially **underspecified** if documentation indicates a manifestation)
3. `G47.63`   (sleep related bruxism)
4. `F45.8`    (other somatoform disorders)

We will run checks to produce denial/warn/flag outputs.

---

### Walkthrough Step 1: Code existence & billable checks (Codes index)

**(a) Check `S43.50A`**
- Query `icd10_codes_fy2026` for exact `code == "S43.50A"`
- Expected result: **not found** OR found as **invalid** (depending on how the official release represents invalid formats)
- But even if it exists in some text source, your system should require that the **valid billable format** exists in codes.

**Result:** candidate is invalid/incomplete → continue to rules for “what fix is required?”

**(b) Check `E11.9`, `G47.63`, `F45.8`**
- All should exist and be billable if present in FY release.

---

### Walkthrough Step 2: Rule checks (Rules index)

**Rule check 1 — 7th character + placeholder X (injury categories)**
- Lookup: `icd10_rules_fy2026` where `rule_type == "requires_7th_char"` and `category3 == "S43"`
- Rule result might indicate:
  - `requires_7th = true`
  - `requires_placeholder_x = true`
  - `min_base_chars_before_7th = 6`

Now evaluate submitted `S43.50A`:
- base code `S43.50` has only 5 characters (excluding dot normalization)
- requires padding to 6th with `X`
- should be `S43.50XA`

**Output recommendation**
- **DENY (or hard error)**: invalid ICD-10 format for category requiring placeholder X
- **Suggested fix**: replace with `S43.50XA` (if documentation supports “initial encounter”)

**Explainability pointer**
- Attach `note_id` for the “7th character required for S43” instruction (from notes)

---

**Rule check 2 — Excludes relationships (F45.8 + G47.63)**
- Lookup `exclusion` rules with `from_scope == "F45.8"` (or scope range containing it)
- Find edge: `excludes1` to `G47.63` (example pattern)
- Excludes1 means “normally not together” but can be valid if unrelated.

**Output recommendation**
- **FLAG for review** (not necessarily deny)
- Rationale: Excludes1 indicates a likely invalid pairing unless documentation supports distinct unrelated conditions

**Explainability pointer**
- Use `note_id` → fetch Excludes1 note text from `notes`

---

**Rule check 3 — Specificity warning (E11.9)**
- Lookup specificity rule for `E11.9`
- Determine if more specific subcodes exist (`E11.xx`)
- If claim documentation (from EHR/NLP) suggests a complication like amyotrophy, retinopathy, neuropathy, etc., then:
  - recommend a more specific code (e.g., `E11.44` for diabetic amyotrophy in the earlier examples)

**Output recommendation**
- If you do **not** have documentation evidence: **WARN** (underspecified risk)
- If you **do** have documentation evidence: **FLAG** (likely coding mismatch / under-specification)

**Explainability pointer**
- Optionally pull includes/with-subterm guidance if you store it; otherwise provide structured explanation: “more specific subcodes exist; payer may reject unspecified”

---

### Walkthrough Step 3: Explainability (Notes index)

For each triggered rule, fetch `note_text`:
- 7th character requirement for category `S43`
- Excludes1 note under `F45.8` referencing `G47.63`
- Any sequencing or additional-code notes if triggered

The denial recommendation payload now includes:
- action: deny/flag/warn
- fix suggestion
- citations to note text for auditors/coders

---

## 5) Why this is better than one index (tradeoffs + advantages)

### The core argument
**Codes, notes, and rules have different shapes and access patterns.**
Separating them improves:
- correctness (clear responsibilities)
- performance (hot paths are isolated)
- maintainability (independent evolution)

### Advantages over a single-index design
1) **Mapping clarity and correctness**
- Codes want strict keyword fields and hierarchy fields.
- Notes want text analyzers and highlight/search.
- Rules want compact edge-like documents for deterministic lookup.
In one index you either bloat mappings or compromise.

2) **Performance isolation (important for denial engines)**
- Most runtime checks are fast, repetitive lookups (valid code? requires 7th? exclusion edge?).
- Notes are heavier text documents.
Three indices let you keep the “hot path” (codes + rules) fast and cache-friendly.

3) **Cleaner explainability**
- Rules decide; notes justify.
- This separation makes it easy to explain internally and to auditors: “this rule fired, here is the exact ICD instruction text.”

4) **Easier evolution and testing**
- You can change parsing of notes or derivation of rules without re-indexing code facts.
- You can add new rule families (e.g., symptom-vs-definitive) as derived docs without touching codes.

5) **Different lifecycle policies**
- You may want different refresh intervals, shard sizing, or ILM policies for notes vs rules.
- With one index, you lose that flexibility.

### Costs / cons of three indices (be honest when defending)
- **More operational overhead**
  - 3 templates/mappings, 3 aliases, 3 ILM policies (if used)
- **App-level assembly required**
  - Denial engine must do multi-search or multiple queries (usually via `_msearch`)
  - You need a small layer that merges code+rule+note results into one response

### When one index could still be acceptable
- Very early stage, low throughput, minimal note search needs
- You prioritize operational simplicity over long-term clarity and performance
- You accept that you may split later once the product hardens

---

## 6) Quick mental model to communicate to the team

- **Codes index** answers: *“What is this code?”*  
- **Rules index** answers: *“Is this claim usage valid?”*  
- **Notes index** answers: *“Where is the ICD justification?”*  

This aligns with coder reality:
- Tabular confirmation (codes)
- Instructional note application (notes)
- Repeated decision logic (rules)

---

## 7) Suggested “denial engine query pattern”

For each claim:
1) Query `codes` for all ICD-10 codes on claim (existence + billable + parents)
2) Query `rules` for:
   - category-level rules for each code (7th char requirements)
   - edge rules for all code pairs (exclusions, sequencing)
   - specificity rules for each code
3) Query `notes` only for triggered `note_id`s (explainability on demand)

This keeps the system fast and keeps explanations precise.

---

## Appendix: Example outputs (what a recommendation might look like)

### Example recommendation: Placeholder X missing
- **Finding**: `S43.50A` invalid format for category requiring placeholder X
- **Action**: DENY / hard-error
- **Fix**: Replace with `S43.50XA` (if documentation supports initial encounter)
- **Evidence**: note text describing required 7th character and X padding for category `S43`

### Example recommendation: Excludes1 pairing
- **Finding**: `F45.8` + `G47.63` is an Excludes1 pair
- **Action**: FLAG for review (potentially valid if unrelated)
- **Evidence**: Excludes1 note text under `F45.8` referencing `G47.63`

### Example recommendation: Under-specified diabetes code
- **Finding**: `E11.9` may be underspecified if documentation indicates a complication
- **Action**: WARN (or FLAG if documentation evidence exists)
- **Fix**: Choose the more specific `E11.xx` code aligned with documented complication

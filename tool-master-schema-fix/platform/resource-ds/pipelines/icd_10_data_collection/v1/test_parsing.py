import asyncio
from icd_10_data_collection.v1.components.tabular_parser.component import (
    TabularParserComponent,
)
from icd_10_data_collection.v1.components.rule_deriver.component import (
    RuleDeriverComponent,
)


async def test_pipeline_logic():
    print("🚀 Starting ICD-10 Pipeline Logic Test...")

    # 1. Initialize Components
    parser = TabularParserComponent()
    deriver = RuleDeriverComponent()

    # Use the sample XML file we just created
    # We need the path relative to the root since we run from root
    release_path = "icd_10_data_collection/v1"
    fy = "2026"

    # 2. Run Parser
    print("\n--- Running TabularParser ---")
    parse_result = await parser.run_async(release_path=release_path, fy=fy)
    codes = parse_result["codes"]
    notes = parse_result["notes"]

    print(f"Parsed {len(codes)} codes and {len(notes)} notes.")

    # Verify a billable code
    s43_50xa = next((c for c in codes if c.code == "S43.50XA"), None)
    if s43_50xa:
        print(f"✅ Found code {s43_50xa.code}: billable={s43_50xa.is_billable}")
    else:
        print("❌ Code S43.50XA not found!")

    # Verify a note
    f45_8_note = next((n for n in notes if n.anchor_code == "F45.8"), None)
    if f45_8_note:
        print(
            f"✅ Found note for {f45_8_note.anchor_code}: type={f45_8_note.note_type}, targets={[t.code for t in f45_8_note.targets]}"
        )
    else:
        print("❌ Note for F45.8 not found!")

    # 3. Run Rule Deriver
    print("\n--- Running RuleDeriver ---")
    deriver_result = await deriver.run_async(codes=codes, notes=notes, fy=fy)
    rules = deriver_result["rules"]

    print(f"Derived {len(rules)} rules.")

    # Verify 7th character rule
    s43_rule = next(
        (
            r
            for r in rules
            if r.rule_type == "requires_7th_char" and r.category3 == "S43"
        ),
        None,
    )
    if s43_rule:
        print(
            f"✅ Found rule for {s43_rule.category3}: requires_7th={s43_rule.requires_7th}, placeholder_x={s43_rule.requires_placeholder_x}"
        )
    else:
        print("❌ Rule for S43 not found!")

    # Verify exclusion rule
    excl_rule = next(
        (r for r in rules if r.rule_type == "exclusion" and r.from_scope == "F45.8"),
        None,
    )
    if excl_rule:
        print(
            f"✅ Found exclusion rule: from={excl_rule.from_scope}, to={excl_rule.to_code}, kind={excl_rule.exclusion_kind}"
        )
    else:
        print("❌ Exclusion rule for F45.8 not found!")

    print("\n✨ Test Complete!")


if __name__ == "__main__":
    asyncio.run(test_pipeline_logic())

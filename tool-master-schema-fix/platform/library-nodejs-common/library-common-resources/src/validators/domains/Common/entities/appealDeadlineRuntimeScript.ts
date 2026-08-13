/**
 * Shared Painless source for the runtime field that backs the "Days Until Due"
 * column (sort/filter/search) on the Claims, Encounters and Services lists.
 *
 * Days Until Due is `now() − appeal_deadline` everywhere, so this emits ONLY the
 * real `appeal_deadline` — the field has the same name in all three indices. When
 * it is absent the runtime field is empty, so sort/filter/search agree with the
 * blank Days Until Due / Appeal Deadline columns, until the pipeline populates
 * `appeal_deadline`. There is no service-date stub (AI-14346). The `containsKey`
 * guard keeps the query valid on indices where `appeal_deadline` isn't mapped
 * (e.g. services today) — otherwise doc-value access would throw and fail all
 * shards.
 */
export const APPEAL_DEADLINE_DUE_DATE_RUNTIME_SCRIPT = `
if (doc.containsKey('appeal_deadline') && doc['appeal_deadline'].size() > 0) {
  emit(doc['appeal_deadline'].value.toInstant().toEpochMilli());
}
`.trim()

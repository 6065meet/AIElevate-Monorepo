/**
 * Shared Painless source for the computed appeal-status field that backs the
 * "Appeal Status" column (display/filter/sort/search) on the Encounters and
 * Services lists — both derive appeal status from the encounter/claim
 * `claim_status` (these indices carry no dedicated appeal_status field).
 *
 * Normalizes `claim_status` to one of approved/submitted/denied/mixed, defaulting
 * to "created". Kept consistent with the frontend appeal-status normalization.
 *
 * NOTE: the Claims list intentionally does NOT use this — claims carry a real
 * `appeal_status` field (no `mixed`), so ClaimsV2List keeps its own script.
 */
export const CLAIM_STATUS_APPEAL_STATUS_RUNTIME_SCRIPT = `
String s = doc['claim_status'].size() > 0 ? doc['claim_status'].value.trim().toLowerCase() : '';
if (s == 'approved' || s == 'submitted' || s == 'denied' || s == 'mixed') { emit(s); }
else { emit('created'); }
`.trim()

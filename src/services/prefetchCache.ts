/**
 * Persistent LLM result cache.
 *
 * Results survive multiple reads and are refreshed in the background whenever
 * screens are mounted. Cache lives only in memory (cleared on full app restart).
 *
 * Subtitle and history summary support an optional history signature so stale
 * entries are automatically rejected when scan history changes.
 */

// ── Home greeting subtitle ────────────────────────────────────────────

let _subtitle: string | null = null;

export function setCachedSubtitle(text: string): void {
  if (text) _subtitle = text;
}
export function getCachedSubtitle(): string | null {
  return _subtitle;
}
/** @deprecated — use getCachedSubtitle (no longer clears on read) */
export function consumeCachedSubtitle(): string | null {
  return _subtitle;
}

// ── Home history summary ──────────────────────────────────────────────

let _historySummary: string | null = null;
let _historySummarySignature: string | null = null;

/**
 * Store a history summary.
 * @param signature — opaque key derived from current scan history;
 *                    pass the same value to getCachedHistorySummary to validate.
 */
export function setCachedHistorySummary(text: string, signature?: string): void {
  if (text) {
    _historySummary = text;
    if (signature != null) _historySummarySignature = signature;
  }
}
/**
 * Retrieve the cached history summary.
 * Returns null if the stored signature doesn't match (scan history changed).
 */
export function getCachedHistorySummary(signature?: string): string | null {
  if (signature != null && _historySummarySignature !== signature) {
    _historySummary = null;
    _historySummarySignature = null;
    return null;
  }
  return _historySummary;
}
export function invalidateHistorySummaryCache(): void {
  _historySummary = null;
  _historySummarySignature = null;
}
/** @deprecated — use getCachedHistorySummary (no longer clears on read) */
export function consumeCachedHistorySummary(): string | null {
  return _historySummary;
}

// ── Chat dynamic starter questions ───────────────────────────────────

let _dynamicQuestions: string[] | null = null;

export function setCachedDynamicQuestions(qs: string[]): void {
  if (qs.length > 0) _dynamicQuestions = qs;
}
export function getCachedDynamicQuestions(): string[] | null {
  return _dynamicQuestions;
}
/** @deprecated — use getCachedDynamicQuestions (no longer clears on read) */
export function consumeCachedDynamicQuestions(): string[] | null {
  return _dynamicQuestions;
}

// ── AI overview per scan result ───────────────────────────────────────

const _aiOverviews = new Map<string, string>();

export function getCachedAiOverview(scanId: string): string | null {
  return _aiOverviews.get(scanId) ?? null;
}
export function setCachedAiOverview(scanId: string, text: string): void {
  if (text) _aiOverviews.set(scanId, text);
}

// ── Zone evaluation per (result, zone index) ─────────────────────────

const _zoneEvals = new Map<string, string>();

export function getCachedZoneEval(scanId: string, zoneIndex: number): string | null {
  return _zoneEvals.get(`${scanId}_${zoneIndex}`) ?? null;
}
export function setCachedZoneEval(scanId: string, zoneIndex: number, text: string): void {
  if (text) _zoneEvals.set(`${scanId}_${zoneIndex}`, text);
}

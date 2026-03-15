/**
 * Simple module-level cache for pre-fetched LLM results.
 * Consumed once — after reading, the cached value is cleared.
 * Used to bridge Loading screen pre-fetch → Home/Chat screen display.
 */

let _subtitle: string | null = null;
let _dynamicQuestions: string[] | null = null;
let _historySummary: string | null = null;

export function setCachedSubtitle(text: string): void {
  if (text) _subtitle = text;
}
export function consumeCachedSubtitle(): string | null {
  const val = _subtitle;
  _subtitle = null;
  return val;
}

export function setCachedDynamicQuestions(qs: string[]): void {
  if (qs.length > 0) _dynamicQuestions = qs;
}
export function consumeCachedDynamicQuestions(): string[] | null {
  const val = _dynamicQuestions;
  _dynamicQuestions = null;
  return val;
}

export function setCachedHistorySummary(text: string): void {
  if (text) _historySummary = text;
}
export function consumeCachedHistorySummary(): string | null {
  const val = _historySummary;
  _historySummary = null;
  return val;
}

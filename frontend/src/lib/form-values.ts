/** Conversions between form inputs and API fields, shared by the add and edit forms. */

/** "Mars, Curiosity" to a list: trimmed, without empties and case-insensitive duplicates. */
export function parseKeywords(text: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of text.split(/[,\n]/)) {
    const keyword = raw.trim();
    const key = keyword.toLowerCase();
    if (keyword && !seen.has(key)) {
      seen.add(key);
      result.push(keyword);
    }
  }
  return result;
}

/** "2015-07-14T00:00:00Z" to "2015-07-14" for <input type="date">. */
export function isoToDateInput(iso: string | null | undefined): string {
  return /^\d{4}-\d{2}-\d{2}/.exec(iso ?? "")?.[0] ?? "";
}

/** "2015-07-14" to "2015-07-14T00:00:00Z"; empty to null. */
export function dateInputToIso(value: string): string | null {
  return value ? `${value}T00:00:00Z` : null;
}

export function emptyToNull(value: string): string | null {
  return value.trim() || null;
}

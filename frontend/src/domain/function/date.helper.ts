/**
 * Date helpers for server-provided timestamps.
 *
 * The backend serializes `LocalDateTime` values (match kickoffs, etc.) as the
 * UTC wall-clock WITHOUT a zone suffix — e.g. `"2026-06-12T17:00:00"`. JS
 * `new Date("2026-06-12T17:00:00")` would parse that as the BROWSER's local
 * time, shifting it by the device offset. So we append `Z` to parse it as UTC,
 * then render in the device's own timezone (the user's effective "account TZ").
 */

/** Parse a server timestamp as UTC (appends `Z` when no zone is present). */
export function parseServerDate(value: string | null | undefined): Date {
  if (!value) return new Date(NaN);
  const hasZone = /([zZ])$|([+-]\d{2}:?\d{2})$/.test(value);
  return new Date(hasZone ? value : value + 'Z');
}

/** Epoch millis of a server timestamp parsed as UTC (NaN when missing). */
export function serverTime(value: string | null | undefined): number {
  return parseServerDate(value).getTime();
}

/**
 * Localized kickoff label in the device's timezone. Includes the timezone
 * short name (e.g. "GMT+2") so the hour is unambiguous. `long` uses full
 * weekday/month names for prominent labels (deadline notes, match hero).
 */
export function formatKickoff(
  value: string | null | undefined,
  opts: { long?: boolean; withZone?: boolean } = {},
): string {
  const d = parseServerDate(value);
  if (isNaN(d.getTime())) return '';
  const withZone = opts.withZone ?? true;
  const fmt: Intl.DateTimeFormatOptions = opts.long
    ? { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' }
    : { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' };
  if (withZone) fmt.timeZoneName = 'short';
  return d.toLocaleString('es-ES', fmt);
}

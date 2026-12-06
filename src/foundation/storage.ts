/**
 * Browser storage for convenience data only, such as an unfinished attempt.
 * Never holds personal information. Every call tolerates storage being
 * unavailable, as it is in some private windows.
 */

const PREFIX = "tape-op:";

export function loadStored<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function saveStored(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage is a convenience; carry on without it */
  }
}

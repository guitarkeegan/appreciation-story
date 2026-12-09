/**
 * Browser storage for convenience data only, such as an unfinished attempt.
 * The one piece of personal information it holds is the name the student
 * types for their result links, so they type it once. Every call tolerates
 * storage being unavailable, as it is in some private windows.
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

export function removeStored(key: string): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    /* nothing was stored, or storage is unavailable */
  }
}

const NAME_KEY = "student-name";

/** The name the student last typed on this device, for any activity. */
export function loadStudentName(): string {
  const stored = loadStored<unknown>(NAME_KEY);
  return typeof stored === "string" ? stored : "";
}

export function saveStudentName(name: string): void {
  saveStored(NAME_KEY, name);
}

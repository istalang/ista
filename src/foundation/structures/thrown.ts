/**
 * What was thrown, as words: JavaScript throws any value, and a message is wanted of each.
 * One home, since every layer catching a host's or a library's throw worded it alike.
 */

/** The message of what was thrown: an error's own, any other value as text. */
export function thrownMessage(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

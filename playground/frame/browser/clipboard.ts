/** Puts `text` on the clipboard, where the page may: a page not allowed to simply does not. */
export function copyText(text: string): void {
  navigator.clipboard?.writeText(text).catch(() => undefined);
}

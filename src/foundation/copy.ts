/**
 * Copies text to the clipboard. Resolves to false when the browser refuses,
 * so the screen can show the text to be copied by hand.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Text and bytes packed into characters that are safe anywhere in a web address. */

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Throws if `encoded` is not base64url. */
export function base64UrlToBytes(encoded: string): Uint8Array {
  const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

export function toBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text));
}

/** Throws if `encoded` is not base64url or does not hold UTF-8 text. */
export function fromBase64Url(encoded: string): string {
  return new TextDecoder("utf-8", { fatal: true }).decode(base64UrlToBytes(encoded));
}

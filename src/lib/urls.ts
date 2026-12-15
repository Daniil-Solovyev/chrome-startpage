import { LocalizedError } from '../i18n/messages';
export function normalizeUrl(value: string): string {
  const input = value.trim();
  if (!input || /\s/.test(input)) throw new LocalizedError('addressSpaces');
  const hasProtocol = /^[a-z][\w+.-]*:/i.test(input) && !/^localhost:\d+/i.test(input);
  if (hasProtocol && !/^https?:\/\//i.test(input)) throw new LocalizedError('httpOnly');
  let url: URL;
  try { url = new URL(hasProtocol ? input : `https://${input}`); }
  catch { throw new LocalizedError('checkAddress'); }
  if (!url.hostname || url.username || url.password || !['http:', 'https:'].includes(url.protocol)) {
    throw new LocalizedError('invalidAddress');
  }
  if (!hasProtocol && !url.hostname.includes('.') && url.hostname !== 'localhost' && !url.hostname.startsWith('[')) {
    throw new LocalizedError('fullAddress');
  }
  return url.href;
}
export function canonicalUrl(value: string): string {
  try { const url = new URL(value); url.hash = ''; return url.href.replace(/\/$/, ''); }
  catch { return value; }
}
export function normalizeBookmarkUrl(value: string): string {
  const input = value.trim();
  if (/^(?:chrome|edge|file|ftp|mailto|about):/i.test(input)) {
    let url: URL;
    try { url = new URL(input); } catch { throw new LocalizedError('invalidBookmark'); }
    if (/^(?:chrome|edge|ftp):$/.test(url.protocol) && !url.hostname) throw new LocalizedError('fullBookmark');
    if (url.protocol === 'about:' && url.pathname !== 'blank') throw new LocalizedError('aboutBlankOnly');
    return url.href;
  }
  return normalizeUrl(input);
}
export const safeBookmarkHref = (value: string): string | undefined => /^(?:(?:https?|chrome|edge|file|ftp):\/\/|mailto:|about:blank$)/i.test(value) ? value : undefined;
export function searchTarget(value: string): string | null {
  const input = value.trim();
  if (!input) return null;
  const address = /^https?:\/\//i.test(input) || (!/\s/.test(input) && /^(?:localhost(?::\d+)?|\[[\da-f:]+\]|[^/@:]+\.[^/@:]+)(?::\d+)?(?:[/?#]|$)/i.test(input));
  if (address) return normalizeUrl(input);
  if (/^(?:javascript|data|file|vbscript):/i.test(input)) throw new LocalizedError('unsupportedAddress');
  return `https://www.google.com/search?q=${encodeURIComponent(input)}`;
}
export function hostname(value: string): string {
  try { return new URL(value).hostname.replace(/^www\./, ''); } catch { return value; }
}

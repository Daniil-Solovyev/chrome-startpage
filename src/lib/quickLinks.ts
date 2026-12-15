import { LocalizedError } from '../i18n/messages';
import type { QuickLink, Settings } from '../types';
import { canonicalUrl } from './urls';

export function visibleQuickLinks(settings: Settings, topSites: { title: string; url: string }[]): (QuickLink & { pinned: boolean })[] {
  const hidden = new Set(settings.hidden.map(canonicalUrl));
  const seen = new Set<string>();
  const items: (QuickLink & { pinned: boolean })[] = [];
  for (const group of ['pinned', 'manual'] as const) {
    for (const item of settings[group]) {
      const key = canonicalUrl(item.url);
      if (!seen.has(key) && !hidden.has(key)) { items.push({ ...item, pinned: group === 'pinned' }); seen.add(key); }
    }
  }
  for (const site of topSites) {
    if (!/^https?:\/\//i.test(site.url)) continue;
    const key = canonicalUrl(site.url);
    if (!seen.has(key) && !hidden.has(key)) { items.push({ ...site, id: `top:${key}`, pinned: false }); seen.add(key); }
  }
  const order = new Map(settings.quickOrder.map((key, i) => [key, i]));
  // Select pins, then saved sites, then Chrome suggestions. Custom order applies within that subset.
  return items.slice(0, settings.quickCount).sort((a, b) => (order.get(canonicalUrl(a.url)) ?? 10000) - (order.get(canonicalUrl(b.url)) ?? 10000));
}

export function toggleQuickPin(settings: Settings, link: QuickLink & { pinned: boolean }) {
  const key = canonicalUrl(link.url);
  const saved = { id: link.id, title: link.title, url: link.url };
  const other = (item: QuickLink) => canonicalUrl(item.url) !== key;
  // Older versions stored manually added sites only in pinned. Keep them even without a topSites match.
  return link.pinned
    ? { pinned: settings.pinned.filter(other), manual: [saved, ...settings.manual] }
    : { pinned: [...settings.pinned, saved], manual: settings.manual.filter(other) };
}

export function saveQuickLink(settings: Settings, link: QuickLink, previous?: QuickLink) {
  const key = canonicalUrl(link.url);
  const previousKey = previous && canonicalUrl(previous.url);
  const matches = (item: QuickLink) => canonicalUrl(item.url) === key;
  if (key !== previousKey && (settings.pinned.some(matches) || settings.manual.some(matches))) {
    throw new LocalizedError('duplicateSite');
  }
  const group = settings.pinned.some(item => canonicalUrl(item.url) === previousKey) ? 'pinned' : 'manual';
  const links = [...settings[group]];
  const position = links.findIndex(item => canonicalUrl(item.url) === previousKey);
  if (position === -1) links.unshift(link);
  else links[position] = link;
  const hidden = settings.hidden.filter(item => canonicalUrl(item) !== key);
  if (previousKey && previousKey !== key) hidden.push(previousKey);
  return { [group]: links, hidden, quickOrder: settings.quickOrder.map(item => item === previousKey ? key : item) };
}

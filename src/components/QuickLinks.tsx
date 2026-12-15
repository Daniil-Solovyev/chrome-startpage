import { useState, type CSSProperties, type DragEvent, type MouseEvent } from 'react';
import { EyeOff, MoreHorizontal, Pin } from 'lucide-react';
import type { QuickLink, Settings } from '../types';
import { visibleQuickLinks } from '../lib/quickLinks';
import { canonicalUrl } from '../lib/urls';
import { AddTile, EmptyState, Favicon, IconButton, SiteLink } from './ui';

export function QuickLinks({ settings, topSites, update, onAdd, onHide, onMenu }: {
  settings: Settings; topSites: { title: string; url: string }[];
  update: (patch: Partial<Settings>) => void; onAdd: () => void; onHide: () => void;
  onMenu: (event: MouseEvent, link: QuickLink & { pinned: boolean }) => void;
}) {
  const links = visibleQuickLinks(settings, topSites); const [over, setOver] = useState<string | null>(null);
  const startDrag = (event: DragEvent, link: QuickLink) => { event.dataTransfer.setData('application/x-startpage-quick', canonicalUrl(link.url)); event.dataTransfer.effectAllowed = 'move'; };
  const drop = (event: DragEvent, url: string) => {
    event.preventDefault(); const source = event.dataTransfer.getData('application/x-startpage-quick'); setOver(null);
    if (!source || source === url) return;
    const order = links.map(item => canonicalUrl(item.url)).filter(key => key !== source);
    order.splice(order.indexOf(url), 0, source); update({ quickOrder: order });
  };
  return <section className="quick-section" aria-labelledby="quick-title"><div className="section-heading"><h2 id="quick-title">Часто посещаемые</h2><div className="section-actions">
      <IconButton label="Скрыть часто посещаемые" onClick={onHide}><EyeOff size={20} /></IconButton>
      <AddTile label="Добавить быстрый сайт" onClick={onAdd} />
    </div></div>
    <div className="quick-grid" style={{ '--quick-columns': Math.min(9, Math.max(8, links.length)) } as CSSProperties}>{links.map(link => <div key={canonicalUrl(link.url)} className={`quick-card glass ${over === link.id ? 'drop-before' : ''}`} draggable onDragStart={event => startDrag(event, link)} onDragEnd={() => setOver(null)}
      onDragOver={event => { if (event.dataTransfer.types.includes('application/x-startpage-quick')) { event.preventDefault(); setOver(link.id); } }} onDragLeave={() => setOver(null)} onDrop={event => drop(event, canonicalUrl(link.url))} onContextMenu={event => { event.preventDefault(); onMenu(event, link); }}>
      <SiteLink className="quick-link" href={link.url} title={`${link.title}\n${link.url}`}><Favicon url={link.url} title={link.title} /><span>{link.title || new URL(link.url).hostname}</span>{link.pinned && <Pin size={10} className="pin-marker" aria-label="Закреплено" />}</SiteLink>
      <IconButton className="icon-button card-menu" label={`Действия: ${link.title}`} onClick={event => onMenu(event, link)}><MoreHorizontal size={14} /></IconButton>
    </div>)}</div>
    {!links.length && <EmptyState title="Здесь будут ваши частые сайты"><p>Chrome покажет их по мере посещения. Любой сайт можно добавить вручную.</p></EmptyState>}
  </section>;
}

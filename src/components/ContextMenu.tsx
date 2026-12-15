import { useMessages } from '../i18n';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface MenuItem { label: string; icon?: ReactNode; action: () => void; danger?: boolean; disabled?: boolean }
export function ContextMenu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  const t = useMessages();
  const ref = useRef<HTMLDivElement>(null); const [position, setPosition] = useState({ left: x, top: y });
  const previous = useRef(document.activeElement);
  useLayoutEffect(() => { ref.current?.setAttribute('popover', 'manual'); ref.current?.showPopover(); const r = ref.current?.getBoundingClientRect(); if (r) setPosition({ left: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), top: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) }); ref.current?.querySelector('button')?.focus(); }, [x, y]);
  useEffect(() => {
    const outside = (event: Event) => { if (event.target instanceof Node && !ref.current?.contains(event.target)) onClose(); };
    const scroll = (event: Event) => { if (!(event.target instanceof Node) || !ref.current?.contains(event.target)) onClose(); };
    document.addEventListener('pointerdown', outside); window.addEventListener('resize', scroll); window.addEventListener('scroll', scroll, true);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', scroll); window.removeEventListener('scroll', scroll, true); if (previous.current instanceof HTMLElement && previous.current.isConnected) previous.current.focus(); };
  }, [onClose]);
  const dialogs = document.querySelectorAll('dialog[open]');
  return createPortal(<div ref={ref} role="menu" aria-label={t.actions} className="context-menu glass" style={position} onContextMenu={event => event.preventDefault()} onKeyDown={event => {
    const buttons = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); onClose(); }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length; buttons[next]?.focus(); }
  }}>{items.map(item => <button key={item.label} role="menuitem" disabled={item.disabled} className={item.danger ? 'danger-text' : ''} onClick={() => { onClose(); item.action(); }}>{item.icon}{item.label}</button>)}</div>, dialogs[dialogs.length - 1] ?? document.querySelector('.start-page') ?? document.body);
}

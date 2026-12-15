import { useMessages } from '../i18n';
import { createContext, useContext, useEffect, useId, useRef, useState, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { X, Globe, LoaderCircle, Plus } from 'lucide-react';
import { chromeApi, isExtension } from '../platform';

export const LinkTarget = createContext<'_blank' | '_self'>('_blank');
export function SiteLink(props: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const target = useContext(LinkTarget);
  return <a {...props} target={target} rel="noopener noreferrer" />;
}
export function IconButton({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" className="icon-button" title={label} aria-label={label} {...props}>{children}</button>;
}
export function AddTile({ label, onClick, className = '' }: { label: string; onClick: ButtonHTMLAttributes<HTMLButtonElement>['onClick']; className?: string }) {
  return <button type="button" className={`add-tile glass ${className}`} aria-label={label} title={label} onClick={onClick}><Plus size={22} strokeWidth={1.6} aria-hidden="true" /></button>;
}
export function FolderIcon({ color = '#87a7f5', small = false }: { color?: string; small?: boolean }) {
  return <span aria-hidden="true" className={`folder-icon${small ? ' small' : ''}`} style={{ '--folder-color': color } as CSSProperties}><span /></span>;
}
export function Favicon({ url, title }: { url: string; title: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const source = isExtension && chromeApi ? `${chromeApi.runtime.getURL('_favicon/')}?pageUrl=${encodeURIComponent(url)}&size=64` : null;
  return <span className="favicon" aria-hidden="true">{source && !failed ? <img src={source} alt="" width="32" height="32" loading="lazy" onError={() => setFailed(true)} /> : <span className="favicon-fallback">{title.trim() ? title.trim().charAt(0).toUpperCase() : <Globe size={22} />}</span>}</span>;
}
export function Modal({ title, icon, children, onClose, className = '', wide = false, locked = false }: { title: string; icon?: ReactNode; children: ReactNode; onClose: () => void; className?: string; wide?: boolean; locked?: boolean }) {
  const t = useMessages();
  const ref = useRef<HTMLDialogElement>(null); const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const titleId = useId(); const [closing, setClosing] = useState(false);
  const close = () => { if (closing || locked) return; setClosing(true); timer.current = setTimeout(onClose, 160); };
  useEffect(() => {
    const dialog = ref.current; const previous = document.activeElement;
    dialog?.showModal();
    return () => { clearTimeout(timer.current); dialog?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''} ${closing ? 'closing' : ''} ${className}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target !== event.currentTarget) return; const r = event.currentTarget.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close(); }}>
    <header className="modal-header"><div className="modal-title">{icon}<h2 id={titleId}>{title}</h2></div><IconButton label={t.close} disabled={locked} onClick={close}><X size={21} /></IconButton></header>
    <div className="modal-body">{children}</div>
  </dialog>;
}
export function FormError({ error }: { error: string }) { return error ? <p role="alert" className="form-error">{error}</p> : null; }
export function SubmitButton({ busy, children }: { busy: boolean; children?: ReactNode }) {
  const t = useMessages();
  return <button type="submit" className="button primary" disabled={busy}>{busy && <LoaderCircle className="spinning" size={16} />}{busy ? t.saving : children ?? t.save}</button>;
}
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) { return <div className="empty-state"><h3>{title}</h3>{children}</div>; }

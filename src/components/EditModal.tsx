import { useMessages } from '../i18n';
import { useState, type FormEvent } from 'react';
import { Link as LinkIcon, FolderPlus } from 'lucide-react';
import { COLORS } from '../types';
import { normalizeBookmarkUrl, normalizeUrl } from '../lib/urls';
import { errorMessage } from '../platform';
import { FolderIcon, FormError, Modal, SubmitButton } from './ui';

export function EditModal({ type, initial, onSave, onClose }: {
  type: 'folder' | 'link' | 'quick'; initial?: { title: string; url?: string; color?: string };
  onSave: (value: { title: string; url?: string; color?: string }) => Promise<void>; onClose: () => void;
}) {
  const t = useMessages();
  const [title, setTitle] = useState(initial?.title ?? ''); const [url, setUrl] = useState(initial?.url ?? '');
  const [color, setColor] = useState(initial?.color ?? COLORS[0]); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const heading = initial ? type === 'folder' ? t.editFolder : t.editLink : type === 'folder' ? t.newFolder : type === 'quick' ? t.addShortcut : t.addLink;
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (busy) return;
    setError(''); setBusy(true);
    try {
      const normalized = type === 'folder' ? undefined : type === 'quick' ? normalizeUrl(url) : normalizeBookmarkUrl(url);
      const name = title.trim() || (normalized ? new URL(normalized).hostname : '');
      if (!name) throw new Error(t.enterName);
      await onSave({ title: name, url: normalized, ...(type === 'folder' ? { color } : {}) }); onClose();
    } catch (error) { setError(errorMessage(error, t)); } finally { setBusy(false); }
  };
  return <Modal title={heading} icon={type === 'folder' ? <FolderPlus size={21} /> : <LinkIcon size={21} />} className={type === 'folder' ? 'folder-edit-modal' : ''} locked={busy} onClose={onClose}>
    <form onSubmit={event => { void submit(event); }} className="form-stack"><label className="field-label">{t.name}<input autoFocus value={title} onChange={event => setTitle(event.target.value)} maxLength={300} placeholder={type === 'folder' ? t.folderExample : t.siteName} /></label>
      {type !== 'folder' && <label className="field-label">{t.siteUrl}<input value={url} onChange={event => setUrl(event.target.value)} maxLength={8000} required autoComplete="url" spellCheck={false} inputMode="url" placeholder="https://example.com" /></label>}
      {type === 'folder' && <fieldset className="color-fieldset"><legend>{t.folderColor}</legend><div className="color-options">{COLORS.map(item => <button type="button" key={item} title={t.color(item)} aria-label={t.color(item)} aria-pressed={color === item} className={color === item ? 'selected' : ''} onClick={() => setColor(item)}><FolderIcon color={item} small /></button>)}<label className="custom-color" title={t.otherColor}><input type="color" value={color} onChange={event => setColor(event.target.value)} aria-label={t.customColor} /></label></div></fieldset>}
      <FormError error={error} /><div className="form-actions"><button className="button" type="button" onClick={onClose} disabled={busy}>{t.cancel}</button><SubmitButton busy={busy} /></div>
    </form>
  </Modal>;
}

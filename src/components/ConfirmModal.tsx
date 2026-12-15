import { useMessages } from '../i18n';
import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { errorMessage } from '../platform';
import { FormError, Modal } from './ui';

export function ConfirmModal({ title, message, confirmLabel, danger, onConfirm, onClose }: { title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => Promise<void>; onClose: () => void }) {
  const t = useMessages();
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <Modal title={title} icon={<AlertTriangle size={21} />} locked={busy} onClose={onClose}><p className="confirm-message">{message}</p><FormError error={error} /><div className="form-actions"><button autoFocus className="button" disabled={busy} onClick={onClose}>{t.cancel}</button><button className={`button ${danger ? 'danger' : 'primary'}`} disabled={busy} onClick={() => { if (busy) return; setBusy(true); void onConfirm().then(onClose).catch(error => setError(errorMessage(error, t))).finally(() => setBusy(false)); }}>{busy ? t.working : confirmLabel}</button></div></Modal>;
}

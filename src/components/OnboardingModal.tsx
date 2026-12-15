import { useState } from 'react';
import { FolderPlus, FolderOpen } from 'lucide-react';
import type { BookmarkNode } from '../types';
import { errorMessage } from '../platform';
import { FolderPicker } from './FolderPicker';
import { FormError, Modal } from './ui';

export function OnboardingModal({ tree, missing, onSelect, onCreate, onClose }: { tree: BookmarkNode[]; missing: boolean; onSelect: (id: string) => Promise<void>; onCreate: () => Promise<void>; onClose: () => void }) {
  const [mode, setMode] = useState<'new' | 'existing'>('new'); const [selected, setSelected] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <Modal title={missing ? 'Выберите папку заново' : 'С чего начнём?'} icon={<FolderOpen size={23} />} locked={busy} onClose={onClose} className="onboarding-modal">
    <p className="intro-copy">{missing ? 'Сохранённая папка не найдена. Возможно, её удалили или настройки перенесены с другого компьютера.' : 'Ваши сайты останутся в закладках Chrome. Выберите папку для стартовой страницы.'}</p>
    <div className="onboarding-choices"><button className={`choice ${mode === 'new' ? 'selected' : ''}`} aria-pressed={mode === 'new'} onClick={() => setMode('new')}><FolderPlus size={24} /><span><strong>Создать «Моя стартовая»</strong><small>Новая папка в закладках Chrome</small></span></button><button className={`choice ${mode === 'existing' ? 'selected' : ''}`} aria-pressed={mode === 'existing'} onClick={() => setMode('existing')}><FolderOpen size={24} /><span><strong>Выбрать существующую папку</strong><small>Использовать сохранённые закладки</small></span></button></div>
    {mode === 'existing' && <FolderPicker tree={tree} value={selected} onChange={setSelected} />}
    <p className="small-note">Существующие папки и ссылки сохранятся на своих местах.</p><FormError error={error} /><div className="form-actions"><button className="button" onClick={onClose} disabled={busy}>Позже</button><button className="button primary" disabled={busy || (mode === 'existing' && !selected)} onClick={() => { setBusy(true); setError(''); void (mode === 'new' ? onCreate() : onSelect(selected)).then(onClose).catch(error => setError(errorMessage(error))).finally(() => setBusy(false)); }}>{busy ? 'Сохраняем…' : mode === 'new' ? 'Создать папку' : 'Выбрать папку'}</button></div>
  </Modal>;
}

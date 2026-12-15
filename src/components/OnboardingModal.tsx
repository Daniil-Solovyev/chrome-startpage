import { useMessages } from '../i18n';
import { LanguageSelect } from './LanguageSelect';
import { useState } from 'react';
import { FolderPlus, FolderOpen } from 'lucide-react';
import type { BookmarkNode, Language } from '../types';
import { errorMessage } from '../platform';
import { FolderPicker } from './FolderPicker';
import { FormError, Modal } from './ui';

export function OnboardingModal({ tree, language, onLanguageChange, missing, onSelect, onCreate, onClose }: { tree: BookmarkNode[]; language: Language; onLanguageChange: (language: Language) => void; missing: boolean; onSelect: (id: string) => Promise<void>; onCreate: () => Promise<void>; onClose: () => void }) {
  const t = useMessages();
  const [mode, setMode] = useState<'new' | 'existing'>('new'); const [selected, setSelected] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <Modal title={missing ? t.reselectFolder : t.welcome} icon={<FolderOpen size={23} />} locked={busy} onClose={onClose} className="onboarding-modal">
    <LanguageSelect value={language} onChange={value => { setError(''); onLanguageChange(value); }} />
    <p className="intro-copy">{missing ? t.folderMissing : t.intro}</p>
    <div className="onboarding-choices"><button className={`choice ${mode === 'new' ? 'selected' : ''}`} aria-pressed={mode === 'new'} onClick={() => setMode('new')}><FolderPlus size={24} /><span><strong>{t.createStartFolder}</strong><small>{t.newBookmarkFolder}</small></span></button><button className={`choice ${mode === 'existing' ? 'selected' : ''}`} aria-pressed={mode === 'existing'} onClick={() => setMode('existing')}><FolderOpen size={24} /><span><strong>{t.selectExisting}</strong><small>{t.useBookmarks}</small></span></button></div>
    {mode === 'existing' && <FolderPicker tree={tree} value={selected} onChange={setSelected} />}
    <p className="small-note">{t.keepBookmarks}</p><FormError error={error} /><div className="form-actions"><button className="button" onClick={onClose} disabled={busy}>{t.laterSetup}</button><button className="button primary" disabled={busy || (mode === 'existing' && !selected)} onClick={() => { setBusy(true); setError(''); void (mode === 'new' ? onCreate() : onSelect(selected)).then(onClose).catch(error => setError(errorMessage(error, t))).finally(() => setBusy(false)); }}>{busy ? t.saving : mode === 'new' ? t.createFolder : t.chooseFolder}</button></div>
  </Modal>;
}

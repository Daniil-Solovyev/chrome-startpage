import { useMessages } from '../i18n';
import { LanguageSelect } from './LanguageSelect';
import { useRef, useState } from 'react';
import { Settings as SettingsIcon, Moon, Sun, Monitor, Upload, Download, RotateCcw, ImagePlus } from 'lucide-react';
import type { BookmarkNode, Settings } from '../types';
import { DEFAULTS } from '../types';
import { readBackground } from '../lib/files';
import { errorMessage } from '../platform';
import { FormError, Modal } from './ui';

export function SettingsModal({ settings, update, root, background, changeBackground, onExport, onImport, onClose }: {
  settings: Settings; update: (patch: Partial<Settings>) => void; root?: BookmarkNode; background: string | null;
  changeBackground: (data: string | null) => Promise<void>;
  onExport: (type: 'settings' | 'bookmarks') => void; onImport: (file: File) => Promise<void>; onClose: () => void;
}) {
  const t = useMessages();
  const [tab, setTab] = useState<'appearance' | 'transfer'>('appearance');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const backgroundInput = useRef<HTMLInputElement>(null); const jsonInput = useRef<HTMLInputElement>(null);
  const perform = async (task: () => Promise<void>) => { setBusy(true); setError(''); try { await task(); } catch (error) { setError(errorMessage(error, t)); } finally { setBusy(false); } };
  return <Modal title={t.settings} icon={<SettingsIcon size={23} />} onClose={onClose} wide className="settings-modal">
    <nav className="settings-tabs" aria-label={t.settingsSections}>{([['appearance', t.appearance], ['transfer', t.transfer]] as const).map(([id, title]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => { setTab(id); setError(''); }}>{title}</button>)}</nav>
    <div className={`settings-content settings-${tab}`}>{tab === 'appearance' && <>
      <section className="settings-section">
        <LanguageSelect value={settings.language} onChange={language => { setError(''); update({ language }); }} />
        <h3>{t.theme}</h3><div className="theme-options">{([{ id: 'dark', title: t.dark, icon: Moon }, { id: 'light', title: t.light, icon: Sun }, { id: 'system', title: t.system, icon: Monitor }] as const).map(({ id, title, icon: Icon }) => <button key={id} className={settings.theme === id ? 'selected' : ''} aria-pressed={settings.theme === id} onClick={() => update({ theme: id })}><Icon size={20} />{title}</button>)}</div></section>
      <section className="settings-section"><h3>{t.background}</h3><div className="background-options"><button className={`background-option mountains ${settings.background === 'mountains' ? 'selected' : ''}`} onClick={() => update({ background: 'mountains' })} aria-pressed={settings.background === 'mountains'}><span>{t.mountains}</span></button><button className={`background-option plain ${settings.background === 'plain' ? 'selected' : ''}`} onClick={() => update({ background: 'plain' })} aria-pressed={settings.background === 'plain'}><span>{t.plain}</span></button>{background && <button className={`background-option custom ${settings.background === 'custom' ? 'selected' : ''}`} style={{ backgroundImage: `url("${background}")` }} onClick={() => update({ background: 'custom' })} aria-pressed={settings.background === 'custom'}><span>{t.myBackground}</span></button>}</div>
        <input ref={backgroundInput} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" aria-label={t.backgroundFile} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void perform(async () => changeBackground(await readBackground(file))); }} />
        <div className="button-row"><button className="button" disabled={busy} onClick={() => backgroundInput.current?.click()}><ImagePlus size={17} />{t.uploadBackground}</button>{background && <button className="text-button" disabled={busy} onClick={() => { void perform(() => changeBackground(null)); }}>{t.removeBackground}</button>}</div><p className="small-note">{t.backgroundHint}</p>
        <Range label={t.dimming} value={settings.dimming} min={0} max={0.85} onChange={dimming => update({ dimming })} />
        <Range label={t.opacity} value={settings.opacity} min={0.05} max={0.9} onChange={opacity => update({ opacity })} />
      </section>
      <section className="settings-section"><h3>{t.pageContent}</h3>
        <label className="setting-row"><span>{t.newTabSetting}</span><input role="switch" type="checkbox" checked={settings.openInNewTab} onChange={event => update({ openInNewTab: event.target.checked })} /></label>
        <label className="setting-row"><span>{t.showQuick}</span><input role="switch" type="checkbox" checked={settings.showQuick} onChange={event => update({ showQuick: event.target.checked })} /></label>
        <label className="setting-row"><span>{t.myFolders}</span><input role="switch" type="checkbox" checked={settings.showFolders} onChange={event => update({ showFolders: event.target.checked })} /></label>
        <label className="setting-row"><span>{t.cardSize}</span><select value={settings.cardSize} onChange={event => update({ cardSize: event.target.value as Settings['cardSize'] })}><option value="compact">{t.compact}</option><option value="normal">{t.normal}</option><option value="large">{t.large}</option></select></label>
        <label className="setting-row"><span>{t.shortcuts}</span><input aria-label={t.shortcutCount} type="number" min="1" max="24" value={settings.quickCount} onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 1 && value <= 24) update({ quickCount: value }); }} /></label>
      </section>
      <button className="text-button reset-button" onClick={() => update({ theme: DEFAULTS.theme, background: DEFAULTS.background, dimming: DEFAULTS.dimming, opacity: DEFAULTS.opacity, cardSize: DEFAULTS.cardSize, quickCount: DEFAULTS.quickCount, openInNewTab: DEFAULTS.openInNewTab, showQuick: true, showFolders: true, view: 'grid' })}><RotateCcw size={16} />{t.resetAppearance}</button>
    </>}
    {tab === 'transfer' && <><section className="settings-section"><h3>{t.settingsAndSites}</h3><p className="muted">{t.settingsSummary}</p><button className="button" onClick={() => onExport('settings')}><Download size={17} />{t.exportSettings}</button></section>
      <section className="settings-section"><h3>{t.foldersAndLinks}</h3><p className="muted">{t.exportSummary(root?.title ?? t.appName)}</p><button className="button" disabled={!root} onClick={() => onExport('bookmarks')}><Download size={17} />{t.exportBookmarks}</button></section>
      <section className="settings-section"><h3>{t.importJson}</h3><p className="muted">{t.importHint}</p><input ref={jsonInput} type="file" accept=".json,application/json" className="visually-hidden" aria-label={t.jsonFile} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void perform(() => onImport(file)); }} /><button className="button primary" disabled={busy} onClick={() => jsonInput.current?.click()}><Upload size={17} />{t.chooseJson}</button></section>
      {settings.hidden.length > 0 && <section className="settings-section"><h3>{t.hiddenSites}</h3><p className="muted">{t.hiddenSitesTotal(settings.hidden.length)}</p><button className="button" onClick={() => update({ hidden: [] })}><RotateCcw size={16} />{t.restoreSites}</button></section>}
    </>}<FormError error={error} /><p className="settings-autosave">{t.autoSave}</p></div>
  </Modal>;
}
function Range({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <label className="range-setting"><span>{label}<output>{Math.round(value * 100)}%</output></span><input type="range" min={min} max={max} step="0.01" value={value} onChange={event => onChange(Number(event.target.value))} /></label>;
}

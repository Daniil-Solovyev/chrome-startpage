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
  const [tab, setTab] = useState<'appearance' | 'transfer'>('appearance');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const backgroundInput = useRef<HTMLInputElement>(null); const jsonInput = useRef<HTMLInputElement>(null);
  const perform = async (task: () => Promise<void>) => { setBusy(true); setError(''); try { await task(); } catch (error) { setError(errorMessage(error)); } finally { setBusy(false); } };
  return <Modal title="Настройки" icon={<SettingsIcon size={23} />} onClose={onClose} wide className="settings-modal">
    <nav className="settings-tabs" aria-label="Разделы настроек">{([['appearance', 'Оформление'], ['transfer', 'Перенос данных']] as const).map(([id, title]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => { setTab(id); setError(''); }}>{title}</button>)}</nav>
    <div className={`settings-content settings-${tab}`}>{tab === 'appearance' && <>
      <section className="settings-section"><h3>Тема</h3><div className="theme-options">{([{ id: 'dark', title: 'Тёмная', icon: Moon }, { id: 'light', title: 'Светлая', icon: Sun }, { id: 'system', title: 'Системная', icon: Monitor }] as const).map(({ id, title, icon: Icon }) => <button key={id} className={settings.theme === id ? 'selected' : ''} aria-pressed={settings.theme === id} onClick={() => update({ theme: id })}><Icon size={20} />{title}</button>)}</div></section>
      <section className="settings-section"><h3>Фон</h3><div className="background-options"><button className={`background-option mountains ${settings.background === 'mountains' ? 'selected' : ''}`} onClick={() => update({ background: 'mountains' })} aria-pressed={settings.background === 'mountains'}><span>Горы на закате</span></button><button className={`background-option plain ${settings.background === 'plain' ? 'selected' : ''}`} onClick={() => update({ background: 'plain' })} aria-pressed={settings.background === 'plain'}><span>Без изображения</span></button>{background && <button className={`background-option custom ${settings.background === 'custom' ? 'selected' : ''}`} style={{ backgroundImage: `url("${background}")` }} onClick={() => update({ background: 'custom' })} aria-pressed={settings.background === 'custom'}><span>Мой фон</span></button>}</div>
        <input ref={backgroundInput} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" aria-label="Файл фонового изображения" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void perform(async () => changeBackground(await readBackground(file))); }} />
        <div className="button-row"><button className="button" disabled={busy} onClick={() => backgroundInput.current?.click()}><ImagePlus size={17} />Загрузить свой фон</button>{background && <button className="text-button" disabled={busy} onClick={() => { void perform(() => changeBackground(null)); }}>Удалить свой фон</button>}</div><p className="small-note">JPEG, PNG или WebP, до 4 МБ. Изображение хранится локально и входит в экспорт настроек.</p>
        <Range label="Затемнение фона" value={settings.dimming} min={0} max={0.85} onChange={dimming => update({ dimming })} />
        <Range label="Плотность карточек" value={settings.opacity} min={0.05} max={0.9} onChange={opacity => update({ opacity })} />
      </section>
      <section className="settings-section"><h3>Содержимое страницы</h3>
        <label className="setting-row"><span>Открывать ссылки в новой вкладке</span><input role="switch" type="checkbox" checked={settings.openInNewTab} onChange={event => update({ openInNewTab: event.target.checked })} /></label>
        <label className="setting-row"><span>Показывать «Часто посещаемые»</span><input role="switch" type="checkbox" checked={settings.showQuick} onChange={event => update({ showQuick: event.target.checked })} /></label>
        <label className="setting-row"><span>Мои папки</span><input role="switch" type="checkbox" checked={settings.showFolders} onChange={event => update({ showFolders: event.target.checked })} /></label>
        <label className="setting-row"><span>Размер карточек</span><select value={settings.cardSize} onChange={event => update({ cardSize: event.target.value as Settings['cardSize'] })}><option value="compact">Компактный</option><option value="normal">Обычный</option><option value="large">Крупный</option></select></label>
        <label className="setting-row"><span>Быстрых сайтов</span><input aria-label="Количество быстрых сайтов" type="number" min="1" max="24" value={settings.quickCount} onChange={event => { const value = Number(event.target.value); if (Number.isInteger(value) && value >= 1 && value <= 24) update({ quickCount: value }); }} /></label>
      </section>
      <button className="text-button reset-button" onClick={() => update({ theme: DEFAULTS.theme, background: DEFAULTS.background, dimming: DEFAULTS.dimming, opacity: DEFAULTS.opacity, cardSize: DEFAULTS.cardSize, quickCount: DEFAULTS.quickCount, openInNewTab: DEFAULTS.openInNewTab, showQuick: true, showFolders: true, view: 'grid' })}><RotateCcw size={16} />Сбросить оформление</button>
    </>}
    {tab === 'transfer' && <><section className="settings-section"><h3>Настройки и быстрые сайты</h3><p className="muted">Внешний вид, свой фон, добавленные вручную, закреплённые и скрытые сайты, порядок и цвета папок.</p><button className="button" onClick={() => onExport('settings')}><Download size={17} />Экспорт настроек</button></section>
      <section className="settings-section"><h3>Папки и ссылки</h3><p className="muted">Отдельная копия содержимого «{root?.title ?? 'Моя стартовая'}». Импорт объединяет папки с одинаковыми названиями и пропускает одинаковые URL внутри папки.</p><button className="button" disabled={!root} onClick={() => onExport('bookmarks')}><Download size={17} />Экспорт структуры</button></section>
      <section className="settings-section"><h3>Импорт из JSON</h3><p className="muted">Выберите экспортированный файл настроек или структуры. Перед применением проверьте предпросмотр.</p><input ref={jsonInput} type="file" accept=".json,application/json" className="visually-hidden" aria-label="JSON-файл для импорта" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void perform(() => onImport(file)); }} /><button className="button primary" disabled={busy} onClick={() => jsonInput.current?.click()}><Upload size={17} />Выбрать JSON-файл</button></section>
      {settings.hidden.length > 0 && <section className="settings-section"><h3>Скрытые сайты</h3><p className="muted">Скрыто сайтов: {settings.hidden.length}.</p><button className="button" onClick={() => update({ hidden: [] })}><RotateCcw size={16} />Вернуть скрытые сайты</button></section>}
    </>}<FormError error={error} /><p className="settings-autosave">Настройки сохраняются автоматически</p></div>
  </Modal>;
}
function Range({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <label className="range-setting"><span>{label}<output>{Math.round(value * 100)}%</output></span><input type="range" min={min} max={max} step="0.01" value={value} onChange={event => onChange(Number(event.target.value))} /></label>;
}

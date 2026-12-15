import { Languages } from 'lucide-react';
import { useMessages } from '../i18n';
import type { Language } from '../types';

export function LanguageSelect({ value, onChange }: { value: Language; onChange: (language: Language) => void }) {
  const t = useMessages();
  return <label className="setting-row language-row">
    <span><Languages size={17} aria-hidden="true" />{t.language}</span>
    <select value={value} onChange={event => onChange(event.target.value as Language)}>
      <option value="ru" lang="ru">Русский</option>
      <option value="en" lang="en">English</option>
    </select>
  </label>;
}

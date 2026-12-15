import { useMessages } from '../i18n';
import { useState, type FormEvent } from 'react';
import { Search, ScanLine } from 'lucide-react';
import { searchTarget } from '../lib/urls';
import { errorMessage } from '../platform';
import { SiteLink } from './ui';

export function GoogleSearch({ notify }: { notify: (message: string, error?: boolean) => void }) {
  const t = useMessages();
  const [query, setQuery] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try { const target = searchTarget(query); if (target) window.location.assign(target); }
    catch (error) { notify(errorMessage(error, t), true); }
  };
  return <section className="search-section" aria-label={t.googleSearch}><div className="google-wordmark" aria-label="Google">Google</div>
    <form className="search-bar" onSubmit={submit} role="search"><button type="submit" aria-label={t.searchGoogle} className="search-icon"><Search size={23} strokeWidth={1.8} /></button>
      <input aria-label={t.searchOrAddress} value={query} onChange={event => setQuery(event.target.value)} placeholder={t.searchPlaceholder} autoComplete="off" spellCheck={false} enterKeyHint="go" />
      <SiteLink href="https://lens.google/" className="lens-link" aria-label={t.googleLens} title={t.imageSearch}><ScanLine size={23} /></SiteLink>
    </form>
  </section>;
}

import { useMessages } from '../i18n';
import { CircleUserRound } from 'lucide-react';
import { SiteLink } from './ui';

export function Header() {
  const t = useMessages();
  return <header className="page-header">
    <nav aria-label={t.mailAndAccount} className="google-nav"><SiteLink href="https://mail.google.com/">{t.mail}</SiteLink>
      <SiteLink className="account" href="https://myaccount.google.com/" aria-label={t.googleAccount} title={t.googleAccount}><CircleUserRound size={32} strokeWidth={1.5} aria-hidden="true" /></SiteLink>
    </nav>
  </header>;
}

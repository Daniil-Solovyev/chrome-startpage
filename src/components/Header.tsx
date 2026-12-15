import { CircleUserRound } from 'lucide-react';
import { SiteLink } from './ui';

export function Header() {
  return <header className="page-header">
    <nav aria-label="Почта и аккаунт" className="google-nav"><SiteLink href="https://mail.google.com/">Почта</SiteLink>
      <SiteLink className="account" href="https://myaccount.google.com/" aria-label="Управление аккаунтом Google" title="Управление аккаунтом Google"><CircleUserRound size={32} strokeWidth={1.5} aria-hidden="true" /></SiteLink>
    </nav>
  </header>;
}

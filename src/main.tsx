import { messages } from './i18n';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { NewTabPage } from './NewTabPage';
import { prepareStartPage } from './services/StartPageService';
import './styles.css';

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error('[My Start Page]', error, info.componentStack); }
  render() {
    const t = document.documentElement.lang === 'en' ? messages.en : messages.ru;
    if (this.state.failed) return <main className="crash-screen"><h1>{t.crashTitle}</h1><p>{t.crashHint}</p><button onClick={() => window.location.reload()}>{t.reload}</button></main>;
    return this.props.children;
  }
}
void prepareStartPage().then(initial => {
  createRoot(document.getElementById('root')!).render(<ErrorBoundary><NewTabPage initial={initial} /></ErrorBoundary>);
});

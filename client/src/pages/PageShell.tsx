import type { ReactNode } from 'react';
import { LANGS, useLang, useT } from '../i18n';
import { Logo } from '../ui/Logo';
import { Icon } from '../ui/Icon';
import { Footer } from '../ui/Footer';

export function PageShell({ title, children }: { title: string; children: ReactNode }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  return (
    <div className="page">
      <header className="topbar page-top">
        <Logo />
        <a className="btn" href="/"><Icon name="home" /> {t('page.toEditor')}</a>
        <label className="lang">
          <Icon name="globe" />
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('top.language')}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
      </header>
      <main className="page-body">
        <h1>{title}</h1>
        {children}
      </main>
      <Footer />
    </div>
  );
}

import { useT } from '../i18n';

export function Footer() {
  const t = useT();
  return (
    <footer className="footer">
      <a href="/privacy">{t('footer.privacy')}</a>
      <a href="/help">{t('top.help')}</a>
      <span>{t('footer.inspired')}</span>
    </footer>
  );
}

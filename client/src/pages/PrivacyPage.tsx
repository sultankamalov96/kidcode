import { useT } from '../i18n';
import { PageShell } from './PageShell';

const SECTIONS = ['what', 'where', 'cloud', 'notcollected', 'delete', 'retention', 'contacts'];

export function PrivacyPage() {
  const t = useT();
  return (
    <PageShell title={t('privacy.title')}>
      <p className="lead">{t('privacy.lead')}</p>
      {SECTIONS.map((s) => (
        <section key={s} className="text-section">
          <h2>{t(`privacy.${s}.h`)}</h2>
          {t(`privacy.${s}.p`).split('\n').map((para, i) => <p key={i}>{para}</p>)}
        </section>
      ))}
    </PageShell>
  );
}

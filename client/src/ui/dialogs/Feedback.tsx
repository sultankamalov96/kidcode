import { useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { api, ApiError } from '../../storage/api';

const SUBJECTS = ['idea', 'bug', 'question', 'other'];

export function Feedback() {
  const t = useT();
  const ui = useUi();
  const [f, setF] = useState({ name: '', email: '', subject: 'question', body: '', website: '' });
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email);
  const ok = f.name.trim().length > 0 && emailOk && f.body.trim().length >= 10 && f.body.length <= 2000;

  const send = async () => {
    if (!ok) return;
    setBusy(true);
    setErr(null);
    try {
      await api.post('/api/messages', f, { auth: false });
      setSent(true);
    } catch (e) {
      setErr(e instanceof ApiError ? e.key : 'error.unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t('top.feedback')} onClose={ui.close}>
      {sent ? (
        <div className="center-msg">
          <Icon name="check" size={48} />
          <p>{t('feedback.thanks')}</p>
          <button className="btn primary" onClick={ui.close}>{t('common.ok')}</button>
        </div>
      ) : (
        <form className="form" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <p className="muted small">{t('feedback.intro')}</p>
          <label className="field"><span>{t('feedback.name')}</span>
            <input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          </label>
          <label className="field"><span>{t('feedback.email')}</span>
            <input type="email" value={f.email} maxLength={120} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          </label>
          <label className="field"><span>{t('feedback.subject')}</span>
            <select value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })}>
              {SUBJECTS.map((s) => <option key={s} value={s}>{t('feedback.subject.' + s)}</option>)}
            </select>
          </label>
          <label className="field"><span>{t('feedback.message')}</span>
            <textarea value={f.body} rows={5} maxLength={2000} onChange={(e) => setF({ ...f, body: e.target.value })} required minLength={10} />
          </label>
          <div className="counter">{f.body.length}/2000</div>
          {/* Ловушка для ботов: людям не видна */}
          <input className="hp" tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} aria-hidden="true" name="website" />
          {err && <p className="error">{t(err)}</p>}
          <div className="row end">
            <button className="btn primary" type="submit" disabled={!ok || busy}><Icon name="mail" /> {t('feedback.send')}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

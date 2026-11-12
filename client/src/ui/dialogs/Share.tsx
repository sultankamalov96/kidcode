import { useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { cloud, shareUrl, type ShareMode } from '../../storage/cloud';
import { ApiError } from '../../storage/api';

/** QR-код как SVG из квадратиков — без innerHTML и внешних сервисов */
export function QrCode({ text, size = 240 }: { text: string; size?: number }) {
  const cells = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const rects: string[] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) rects.push(`M${x} ${y}h1v1h-1z`);
    return { n, d: rects.join('') };
  }, [text]);
  return (
    <svg width={size} height={size} viewBox={`-2 -2 ${cells.n + 4} ${cells.n + 4}`} role="img" aria-label="QR" shapeRendering="crispEdges" className="qr">
      <rect x={-2} y={-2} width={cells.n + 4} height={cells.n + 4} fill="#fff" />
      <path d={cells.d} fill="#000" />
    </svg>
  );
}

export function Share() {
  const t = useT();
  const ui = useUi();
  const arg = ui.modalArg as { id: number; title: string; token: string | null };
  const [token, setToken] = useState<string | null>(arg.token);
  const [mode, setMode] = useState<ShareMode>('copy');
  const [err, setErr] = useState<string | null>(null);
  const [big, setBig] = useState(false);

  useEffect(() => {
    if (token) return;
    cloud.share(arg.id).then(setToken).catch((e) => setErr(e instanceof ApiError ? e.key : 'error.unknown'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const url = token ? shareUrl(token, mode) : '';
  return (
    <Modal title={t('share.title', { title: arg.title || t('project.untitled') })} onClose={() => ui.open('cloudProjects')} wide={big}>
      {err && <p className="error">{t(err)}</p>}
      {!token && !err && <p className="muted">{t('common.loading')}</p>}
      {token && (
        <div className={'share' + (big ? ' big' : '')}>
          <div className="tabs">
            <button className={'tab' + (mode === 'copy' ? ' on' : '')} onClick={() => setMode('copy')}>{t('share.modeCopy')}</button>
            <button className={'tab' + (mode === 'repeat' ? ' on' : '')} onClick={() => setMode('repeat')}>{t('share.modeRepeat')}</button>
          </div>
          <p className="muted small">{t(mode === 'copy' ? 'share.copyHint' : 'share.repeatHint')}</p>
          <button className="qr-box" onClick={() => setBig(!big)} title={t('share.bigger')} aria-label={t('share.bigger')}>
            <QrCode text={url} size={big ? 520 : 240} />
          </button>
          <div className="share-link">
            <input readOnly value={url} onFocus={(e) => e.target.select()} aria-label={t('share.link')} />
            <button className="btn" onClick={() => navigator.clipboard?.writeText(url).then(() => ui.showToast('toast.linkCopied'))}>
              <Icon name="copy" /> {t('share.copy')}
            </button>
          </div>
          <div className="row end">
            <button
              className="btn danger"
              onClick={async () => {
                try { await cloud.unshare(arg.id); ui.showToast('toast.shareOff'); ui.open('cloudProjects'); } catch (e) { setErr(e instanceof ApiError ? e.key : 'error.unknown'); }
              }}
            >
              <Icon name="lock" /> {t('share.off')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

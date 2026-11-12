import { useEffect, useRef, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { addRecording, setBlockValue } from '../../store/actions';
import { playDataUrl } from '../../audio';

const MAX_SEC = 10;
type Phase = 'idle' | 'recording' | 'ready' | 'denied' | 'unsupported';

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });
}

export function Recorder() {
  const t = useT();
  const ui = useUi();
  const arg = ui.modalArg as { charId: string; assign?: { charId: string; scriptId: string; blockId: string } };
  const [phase, setPhase] = useState<Phase>(typeof MediaRecorder === 'undefined' || !navigator.mediaDevices ? 'unsupported' : 'idle');
  const [left, setLeft] = useState(MAX_SEC);
  const [data, setData] = useState<{ url: string; duration: number } | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>();
  const started = useRef(0);

  const release = () => {
    clearInterval(timer.current);
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
  };
  useEffect(() => () => {
    if (rec.current?.state === 'recording') rec.current.stop();
    release();
  }, []);

  const start = async () => {
    // Доступ к микрофону спрашиваем только после нажатия кнопки записи
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setPhase('denied');
      return;
    }
    const chunks: Blob[] = [];
    const mr = new MediaRecorder(stream.current);
    rec.current = mr;
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = async () => {
      release();
      const blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
      const url = await blobToDataUrl(blob);
      setData({ url: url.replace(/^data:audio\/([a-z0-9.+-]+);codecs=[^;,]+/i, 'data:audio/$1'), duration: Math.min(MAX_SEC, (Date.now() - started.current) / 1000) });
      setPhase('ready');
    };
    started.current = Date.now();
    mr.start();
    setPhase('recording');
    setLeft(MAX_SEC);
    timer.current = setInterval(() => {
      const l = MAX_SEC - Math.floor((Date.now() - started.current) / 1000);
      setLeft(l);
      if (l <= 0) mr.state === 'recording' && mr.stop();
    }, 200);
  };

  const stop = () => rec.current?.state === 'recording' && rec.current.stop();

  const save = () => {
    if (!data) return;
    const id = addRecording(arg.charId, { name: '', data: data.url, duration: data.duration });
    if (id && arg.assign) setBlockValue(arg.assign.charId, arg.assign.scriptId, arg.assign.blockId, id);
    ui.close();
  };

  return (
    <Modal title={t('rec.title')} onClose={ui.close}>
      <div className="recorder">
        {phase === 'denied' || phase === 'unsupported' ? (
          <div className="rec-denied">
            <svg width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="56" fill="#ffe5e5" />
              <rect x="46" y="22" width="28" height="48" rx="14" fill="#ff5c5c" />
              <path d="M34 58a26 26 0 0 0 52 0M60 84v14M46 98h28" stroke="#ff5c5c" strokeWidth="6" fill="none" strokeLinecap="round" />
              <path d="M24 24l72 72" stroke="#2b2b3a" strokeWidth="8" strokeLinecap="round" />
            </svg>
            <p>{t(phase === 'denied' ? 'rec.denied' : 'rec.unsupported')}</p>
          </div>
        ) : (
          <>
            <button
              className={'rec-big' + (phase === 'recording' ? ' on' : '')}
              onClick={phase === 'recording' ? stop : start}
              aria-label={phase === 'recording' ? t('rec.stop') : t('rec.start')}
              title={phase === 'recording' ? t('rec.stop') : t('rec.start')}
            >
              {phase === 'recording' ? <span className="rec-count">{left}</span> : <Icon name="mic" size={56} />}
            </button>
            <p className="muted">{phase === 'recording' ? t('rec.recording') : t('rec.hint', { n: MAX_SEC })}</p>
            {phase === 'ready' && data && (
              <div className="row center">
                <button className="btn" onClick={() => playDataUrl('preview-new', data.url)}><Icon name="play" /> {t('rec.play')}</button>
                <button className="btn" onClick={start}><Icon name="reset" /> {t('rec.again')}</button>
                <button className="btn primary" onClick={save}><Icon name="check" /> {t('common.save')}</button>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

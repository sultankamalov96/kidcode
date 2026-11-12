import { useEffect, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { findChar, useProject } from '../../store/project';
import { addFrame, deleteFrame, deleteRecording, updateCharacter } from '../../store/actions';
import { imageUrl } from '../../library';
import { playDataUrl } from '../../audio';
import { MAX_FRAMES, MAX_RECORDINGS, allFrames } from '../../model/types';

export function EditCharacter() {
  const t = useT();
  const ui = useUi();
  const id = ui.modalArg as string;
  const ch = useProject((s) => findChar(s.project, id));
  const [name, setName] = useState(ch?.name ?? '');
  if (!ch) return null;
  const frames = allFrames(ch);
  const url = imageUrl(ch.image);
  const saveName = () => {
    const n = name.trim().slice(0, 40);
    if (n && n !== ch.name) updateCharacter(ch.id, { name: n });
  };
  const paint = (frame: number) => {
    saveName();
    ui.close();
    ui.openPaint({ kind: 'character', charId: ch.id, frame, initial: imageUrl(frames[frame]) });
  };
  return (
    <Modal title={t('chars.edit')} onClose={() => { saveName(); ui.close(); }}>
      <div className="edit-char">
        <div className="edit-char-img"><FramePreview urls={frames.map((f) => imageUrl(f) ?? '')} fallback={url} /></div>
        <div className="edit-char-fields">
          <label className="field">
            <span>{t('chars.name')}</span>
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={saveName} />
          </label>
        </div>
      </div>
      <h3 className="sub">{t('frames.title')}</h3>
      <p className="muted small">{t('frames.hint')}</p>
      <div className="frame-strip">
        {frames.map((f, i) => (
          <div key={i} className="frame-item">
            <button className="frame-img" onClick={() => paint(i)} title={t('chars.editDrawing')} aria-label={t('frames.item', { n: i + 1 })}>
              <img src={imageUrl(f) ?? ''} alt="" />
              <span className="frame-num">{i + 1}</span>
              <span className="frame-edit"><Icon name="brush" size={16} /></span>
            </button>
            {frames.length > 1 && (
              <button className="mini danger" onClick={() => ui.ask({ text: t('confirm.deleteFrame', { n: i + 1 }), icon: 'trash', onYes: () => deleteFrame(ch.id, i) })} aria-label={t('common.delete')} title={t('common.delete')}>
                <Icon name="trash" size={16} />
              </button>
            )}
          </div>
        ))}
        {frames.length < MAX_FRAMES && (
          <button className="add-btn frame-add" onClick={() => { const i = addFrame(ch.id); if (i !== null) paint(i); }} title={t('frames.add')} aria-label={t('frames.add')}>
            <Icon name="plus" size={28} />
          </button>
        )}
      </div>
      <h3 className="sub">{t('rec.title')}</h3>
      <div className="rec-list">
        {ch.sounds.map((r, i) => (
          <div key={r.id} className="rec-item">
            <span className="rec-num">{i + 1}</span>
            <button className="mini" onClick={() => playDataUrl('preview', r.data)} aria-label={t('rec.play')} title={t('rec.play')}>
              <Icon name="play" size={18} />
            </button>
            <span className="rec-dur">{r.duration.toFixed(1)} {t('common.sec')}</span>
            <button
              className="mini danger"
              aria-label={t('common.delete')}
              title={t('common.delete')}
              onClick={() => ui.ask({ text: t('confirm.deleteRecording'), icon: 'trash', onYes: () => deleteRecording(ch.id, r.id) })}
            >
              <Icon name="trash" size={18} />
            </button>
          </div>
        ))}
        {ch.sounds.length < MAX_RECORDINGS ? (
          <button className="btn" onClick={() => { saveName(); ui.open('recorder', { charId: ch.id }); }}>
            <Icon name="mic" /> {t('rec.new')}
          </button>
        ) : (
          <p className="muted">{t('rec.max', { n: MAX_RECORDINGS })}</p>
        )}
      </div>
    </Modal>
  );
}

/** Превью анимации: кадры сменяются раз в 0,4 с */
function FramePreview({ urls, fallback }: { urls: string[]; fallback: string | null }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (urls.length < 2) return;
    const h = setInterval(() => setI((n) => (n + 1) % urls.length), 400);
    return () => clearInterval(h);
  }, [urls.length]);
  const src = urls[i % Math.max(1, urls.length)] || fallback;
  return src ? <img src={src} alt="" /> : null;
}

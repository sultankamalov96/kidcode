import { useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { findChar, useProject } from '../../store/project';
import { deleteRecording, updateCharacter } from '../../store/actions';
import { imageUrl } from '../../library';
import { playDataUrl } from '../../audio';
import { MAX_RECORDINGS } from '../../model/types';

export function EditCharacter() {
  const t = useT();
  const ui = useUi();
  const id = ui.modalArg as string;
  const ch = useProject((s) => findChar(s.project, id));
  const [name, setName] = useState(ch?.name ?? '');
  if (!ch) return null;
  const url = imageUrl(ch.image);
  const saveName = () => {
    const n = name.trim().slice(0, 40);
    if (n && n !== ch.name) updateCharacter(ch.id, { name: n });
  };
  return (
    <Modal title={t('chars.edit')} onClose={() => { saveName(); ui.close(); }}>
      <div className="edit-char">
        <div className="edit-char-img">{url && <img src={url} alt="" />}</div>
        <div className="edit-char-fields">
          <label className="field">
            <span>{t('chars.name')}</span>
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={saveName} />
          </label>
          <button
            className="btn"
            onClick={() => {
              saveName();
              ui.close();
              ui.openPaint({ kind: 'character', charId: ch.id, initial: url });
            }}
          >
            <Icon name="brush" /> {t('chars.editDrawing')}
          </button>
        </div>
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

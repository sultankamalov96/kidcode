import { useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { useProject } from '../../store/project';
import { addText, deleteText, updateText } from '../../store/actions';
import { TEXT_COLORS, type TextSize } from '../../model/types';

export function TextDialog() {
  const t = useT();
  const ui = useUi();
  const id = ui.modalArg as string | null;
  const existing = useProject((s) => s.project.scenes.flatMap((sc) => sc.texts).find((x) => x.id === id));
  const [text, setText] = useState(existing?.text ?? '');
  const [size, setSize] = useState<TextSize>(existing?.size ?? 'medium');
  const [color, setColor] = useState(existing?.color ?? '#000000');

  const ok = () => {
    const v = text.trim().slice(0, 80);
    if (!v) return;
    if (existing) updateText(existing.id, { text: v, size, color });
    else addText({ text: v, size, color, x: 10, y: 2 });
    ui.close();
  };

  return (
    <Modal title={t('top.text')} onClose={ui.close}>
      <input
        className="big-input"
        autoFocus
        value={text}
        maxLength={80}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && ok()}
        style={{ color: color === '#ffffff' ? '#2b2b3a' : color }}
        aria-label={t('top.text')}
      />
      <div className="counter">{text.length}/80</div>
      <div className="row">
        {(['small', 'medium', 'large'] as TextSize[]).map((s) => (
          <button key={s} className={'size-btn ' + s + (s === size ? ' on' : '')} onClick={() => setSize(s)} aria-label={t('text.' + s)} title={t('text.' + s)}>
            A
          </button>
        ))}
      </div>
      <div className="row colors">
        {TEXT_COLORS.map((c) => (
          <button key={c} className={'swatch' + (c === color ? ' on' : '')} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
        ))}
      </div>
      <div className="row end">
        {existing && (
          <button className="btn danger" onClick={() => { deleteText(existing.id); ui.close(); }}>
            <Icon name="trash" /> {t('common.delete')}
          </button>
        )}
        <button className="btn primary" disabled={!text.trim()} onClick={ok}>
          <Icon name="check" /> {t('common.ok')}
        </button>
      </div>
    </Modal>
  );
}

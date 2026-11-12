import { useState } from 'react';
import { BLOCK_DEFS, CATEGORIES, CATEGORY_COLORS, type Category } from '../model/blocks';
import { useT } from '../i18n';
import { SingleBlock } from './BlockSvg';
import { beginPointer, useDrag } from './drag';
import { ICONS } from './icons';
import { useSelectedChar } from '../store/project';

const CAT_ICON: Record<Category, keyof typeof ICONS> = {
  events: 'START_FLAG',
  motion: 'MOVE_RIGHT',
  looks: 'SAY',
  sound: 'PLAY_SOUND',
  control: 'WAIT',
  end: 'END',
};

export function Palette() {
  const t = useT();
  const [cat, setCat] = useState<Category>('events');
  const overPalette = useDrag((s) => s.overPalette);
  const dragging = useDrag((s) => !!s.chain);
  const ch = useSelectedChar();
  const speaking = useDrag((s) => s.speaking);
  return (
    <div className={'palette' + (overPalette ? ' trash-hot' : '') + (dragging ? ' dragging' : '')} data-drop="palette">
      <div className="cats" role="tablist">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={c === cat}
            className={'cat' + (c === cat ? ' on' : '')}
            style={{ background: CATEGORY_COLORS[c].fill, borderColor: CATEGORY_COLORS[c].stroke }}
            title={t('cat.' + c)}
            aria-label={t('cat.' + c)}
            onClick={() => setCat(c)}
          >
            <svg viewBox="0 0 40 40" width="30" height="30">{ICONS[CAT_ICON[c]]()}</svg>
          </button>
        ))}
      </div>
      <div className="blocks">
        {BLOCK_DEFS.filter((d) => d.category === cat).map((d) => (
          <div
            key={d.type}
            className={'pal-block' + (ch ? '' : ' disabled') + (speaking === d.type ? ' speaking' : '')}
            title={t('block.' + d.type)}
            aria-label={t('block.' + d.type)}
            role="button"
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              beginPointer(e, { kind: 'palette', type: d.type }, { left: r.left + 2, top: r.top + 2 });
            }}
          >
            <SingleBlock type={d.type} />
          </div>
        ))}
        {dragging && <div className="trash-hint">{t('palette.dropToDelete')}</div>}
      </div>
    </div>
  );
}

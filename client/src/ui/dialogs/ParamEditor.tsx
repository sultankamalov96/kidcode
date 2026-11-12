import { useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { NumberPad } from './NumberPad';
import { useLang, useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { activeScene, findChar, useActiveScene, useProject } from '../../store/project';
import { imageUrl } from '../../library';
import { setBlockValue } from '../../store/actions';
import { BLOCKS, clampValue } from '../../model/blocks';
import { MAX_RECORDINGS, MESSAGE_COLORS, type Block } from '../../model/types';
import { getSounds, libName } from '../../library';
import { cellOf } from '../../model/blocks';
import { playDataUrl, playLibrarySound } from '../../audio';
import { SingleBlock } from '../../workspace/BlockSvg';

interface Arg {
  charId: string;
  scriptId: string;
  blockId: string;
}

function findBlock(blocks: Block[], id: string): Block | undefined {
  for (const b of blocks) {
    if (b.id === id) return b;
    const c = b.children && findBlock(b.children, id);
    if (c) return c;
  }
  return undefined;
}

export function ParamEditor() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const ui = useUi();
  const arg = ui.modalArg as Arg;
  const ch = useProject((s) => findChar(s.project, arg.charId));
  const sceneCount = useProject((s) => s.project.scenes.length);
  const scene = useActiveScene();
  const block = ch?.scripts.find((s) => s.id === arg.scriptId) && findBlock(ch.scripts.find((s) => s.id === arg.scriptId)!.blocks, arg.blockId);
  const [num, setNum] = useState(String(block?.value ?? ''));
  const [text, setText] = useState(String(block?.value ?? ''));
  if (!ch || !block) return null;
  const def = BLOCKS[block.type];
  const p = def.param;
  const set = (v: number | string) => {
    const c = clampValue(block.type, v);
    if (c !== undefined) setBlockValue(arg.charId, arg.scriptId, arg.blockId, c);
  };
  const done = (v: number | string) => {
    set(v);
    ui.close();
  };

  let body: React.ReactNode = null;
  switch (p.kind) {
    case 'number': {
      const n = Number(num);
      const bad = num !== '' && (n < p.min || n > p.max);
      body = (
        <>
          <NumberPad value={num} onChange={setNum} maxLen={String(p.max).length} onDone={() => num !== '' && done(n)} />
          <p className={'range' + (bad ? ' bad' : '')}>{t('param.range', { min: p.min, max: p.max })}</p>
        </>
      );
      break;
    }
    case 'color':
      body = (
        <div className="row colors big">
          {MESSAGE_COLORS.map((c, i) => (
            <button key={c} className={'swatch' + (i === block.value ? ' on' : '')} style={{ background: c }} onClick={() => done(i)} aria-label={String(i + 1)} />
          ))}
        </div>
      );
      break;
    case 'text':
      body = (
        <>
          <input className="big-input" autoFocus value={text} maxLength={p.maxLength} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && done(text)} />
          <div className="counter">{text.length}/{p.maxLength}</div>
          <div className="row end">
            <button className="btn primary" onClick={() => done(text)}><Icon name="check" /> {t('common.ok')}</button>
          </div>
        </>
      );
      break;
    case 'sound':
      body = (
        <div className="sound-list">
          {getSounds().map((s) => (
            <div key={s.id} className={'sound-item' + (s.id === block.value ? ' on' : '')}>
              <button className="mini" onClick={() => playLibrarySound(s.id)} aria-label={t('rec.play')} title={t('rec.play')}><Icon name="play" size={18} /></button>
              <button className="sound-name" onClick={() => done(s.id)}>{libName(s.names, lang)}</button>
            </div>
          ))}
        </div>
      );
      break;
    case 'recording':
      body = (
        <div className="sound-list">
          {ch.sounds.map((r, i) => (
            <div key={r.id} className={'sound-item' + (r.id === block.value ? ' on' : '')}>
              <button className="mini" onClick={() => playDataUrl('preview', r.data)} aria-label={t('rec.play')}><Icon name="play" size={18} /></button>
              <button className="sound-name" onClick={() => done(r.id)}>{t('rec.item', { n: i + 1 })}</button>
            </div>
          ))}
          {ch.sounds.length < MAX_RECORDINGS && (
            <button className="btn" onClick={() => ui.open('recorder', { charId: ch.id, assign: arg })}>
              <Icon name="mic" /> {t('rec.new')}
            </button>
          )}
        </div>
      );
      break;
    case 'speed':
      body = (
        <div className="row big-choices">
          {[0, 1, 2].map((v) => (
            <button key={v} className={'choice' + (v === block.value ? ' on' : '')} onClick={() => done(v)} title={t('speed.' + v)} aria-label={t('speed.' + v)}>
              <SingleBlock type="SPEED" value={v} />
              <span>{t('speed.' + v)}</span>
            </button>
          ))}
        </div>
      );
      break;
    case 'cell': {
      const cur = cellOf(Number(block.value ?? p.def));
      const bg = imageUrl(scene.background);
      const start = ch.start;
      body = (
        <>
          <p className="muted small">{t('param.pickCell')}</p>
          <div className="cell-picker" style={bg ? { backgroundImage: `url("${bg}")` } : undefined}>
            {Array.from({ length: 300 }, (_, i) => {
              const c = cellOf(i);
              const on = c.x === cur.x && c.y === cur.y;
              const home = Math.round(start.x) === c.x && Math.round(start.y) === c.y;
              return (
                <button
                  key={i}
                  className={'cell' + (on ? ' on' : '') + (home ? ' home' : '')}
                  onClick={() => done(i)}
                  aria-label={`${c.x + 1}, ${c.y + 1}`}
                  title={`${c.x + 1}, ${c.y + 1}`}
                />
              );
            })}
          </div>
        </>
      );
      break;
    }
    case 'scene':
      body = (
        <div className="row big-choices">
          {Array.from({ length: Math.max(sceneCount, 1) }, (_, i) => i + 1).map((n) => (
            <button key={n} className={'choice scene-choice' + (n === block.value ? ' on' : '')} onClick={() => done(n)}>{n}</button>
          ))}
        </div>
      );
      break;
  }
  return (
    <Modal wide={p.kind === 'cell'} title={<span className="param-title"><SingleBlock type={block.type} size={0.6} />{t('block.' + block.type)}</span>} onClose={ui.close}>
      {body}
    </Modal>
  );
}

export { activeScene };

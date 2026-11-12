import { useMemo, useState } from 'react';
import { BLOCK_DEFS, CATEGORIES, CATEGORY_COLORS, type Category } from '../model/blocks';
import { useLang, useT } from '../i18n';
import { speakKey } from '../audio/voice';
import { SingleBlock } from '../workspace/BlockSvg';
import { PageShell } from './PageShell';
import { Icon } from '../ui/Icon';
import type { BlockType } from '../model/types';

/** Короткий пример: цепочка «флаг → блок → конец» и анимация героя */
function Example({ type }: { type: BlockType }) {
  const def = BLOCK_DEFS.find((d) => d.type === type)!;
  const chain: BlockType[] = def.trigger ? [type, 'MOVE_RIGHT'] : def.terminal ? ['START_FLAG', 'MOVE_RIGHT', type] : ['START_FLAG', type, 'END'];
  return (
    <div className="help-example">
      <div className="mini-chain">
        {chain.map((b, i) => <SingleBlock key={i} type={b} size={0.5} />)}
      </div>
      <div className="mini-stage">
        <span className={'mini-hero anim-' + type.toLowerCase()} />
      </div>
    </div>
  );
}

export function HelpPage() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [q, setQ] = useState('');
  const list = useMemo(
    () => BLOCK_DEFS.filter((d) => (cat === 'all' || d.category === cat) && t('block.' + d.type).toLowerCase().includes(q.trim().toLowerCase())),
    [cat, q, t],
  );
  return (
    <PageShell title={t('help.title')}>
      <p className="lead">{t('help.lead')}</p>
      <div className="gal-tools">
        <label className="search">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} aria-label={t('common.search')} />
        </label>
        <div className="chips">
          <button className={'chip' + (cat === 'all' ? ' on' : '')} onClick={() => setCat('all')}>{t('libcat.all')}</button>
          {CATEGORIES.map((c) => (
            <button key={c} className={'chip' + (cat === c ? ' on' : '')} style={{ borderColor: CATEGORY_COLORS[c].fill }} onClick={() => setCat(c)}>
              {t('cat.' + c)}
            </button>
          ))}
        </div>
      </div>
      <div className="help-grid">
        {list.map((d) => (
          <article key={d.type} className="help-card" style={{ borderTopColor: CATEGORY_COLORS[d.category].fill }}>
            <div className="help-head">
              <SingleBlock type={d.type} />
              <div>
                <h3>{t('block.' + d.type)}</h3>
                <span className="help-cat">{t('cat.' + d.category)}</span>
              </div>
              <button className="mini speak-btn" onClick={() => void speakKey('block.' + d.type, lang)} title={t('help.listen')} aria-label={t('help.listen')}>
                <Icon name="play" size={18} />
              </button>
            </div>
            <p>{t('help.' + d.type)}</p>
            <Example type={d.type} />
          </article>
        ))}
        {list.length === 0 && <p className="muted">{t('help.nothing')}</p>}
      </div>
    </PageShell>
  );
}

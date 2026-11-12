import { memo } from 'react';
import type { Block, Character } from '../model/types';
import { MESSAGE_COLORS } from '../model/types';
import { BLOCKS, CATEGORY_COLORS } from '../model/blocks';
import { ICONS } from './icons';
import { BH, BW, PILL_H, REP_LEFT, REP_RIGHT, REP_TOP, TAB, TOTAL_H, layoutChain, type Item } from './layout';
import { useT } from '../i18n';

const R = 10;

function bodyPath(trigger: boolean, terminal: boolean, w = BW): string {
  const right = terminal
    ? `V ${BH - R}`
    : `V 20 L ${w + TAB - 2} 22 Q ${w + TAB} 30 ${w + TAB - 2} 38 L ${w} 40 V ${BH - R}`;
  const left = trigger
    ? `H 22 Q 0 ${BH} 0 ${BH / 2} Q 0 0 22 0`
    : `H ${R} Q 0 ${BH} 0 ${BH - R} V 40 L ${TAB - 2} 38 Q ${TAB} 30 ${TAB - 2} 22 L 0 20 V ${R} Q 0 0 ${R} 0`;
  const start = trigger ? 22 : R;
  return `M ${start} 0 H ${w - R} Q ${w} 0 ${w} ${R} ${right} Q ${w} ${BH} ${w - R} ${BH} ${left} Z`;
}

function repeatPath(w: number, rise: number): string {
  const top = -rise;
  const innerTop = top + REP_TOP - 4;
  const outer =
    `M ${R} ${top} H ${w - R} Q ${w} ${top} ${w} ${top + R} V 20 L ${w + TAB - 2} 22 Q ${w + TAB} 30 ${w + TAB - 2} 38 L ${w} 40 ` +
    `V ${BH - R} Q ${w} ${BH} ${w - R} ${BH} H ${w - REP_RIGHT} V ${innerTop} H ${REP_LEFT} V ${BH} H ${R} Q 0 ${BH} 0 ${BH - R} ` +
    `V 40 L ${TAB - 2} 38 Q ${TAB} 30 ${TAB - 2} 22 L 0 20 V ${top + R} Q 0 ${top} ${R} ${top} Z`;
  return outer;
}

export interface ParamInfo {
  text?: string;
  color?: string;
  icon?: 'note' | 'mic' | 'scene';
}

export function paramInfo(b: Block, ch: Character | undefined, soundName: (id: string) => string): ParamInfo | null {
  const p = BLOCKS[b.type].param;
  switch (p.kind) {
    case 'none':
      return null;
    case 'number':
      return { text: String(b.value ?? p.def) };
    case 'color':
      return { color: MESSAGE_COLORS[Number(b.value ?? 0)] };
    case 'text': {
      const s = String(b.value ?? '');
      return { text: s ? (s.length > 5 ? s.slice(0, 4) + '…' : s) : 'Aa' };
    }
    case 'sound':
      return { icon: 'note', text: soundName(String(b.value ?? '')).slice(0, 4) };
    case 'recording': {
      const idx = ch?.sounds.findIndex((r) => r.id === b.value) ?? -1;
      return { icon: 'mic', text: idx >= 0 ? String(idx + 1) : '?' };
    }
    case 'speed':
      return { text: ['◀', '▶', '▶▶'][Number(b.value ?? 1)] };
    case 'scene':
      return { icon: 'scene', text: String(b.value ?? 1) };
    case 'cell': {
      const v = Number(b.value ?? p.def);
      return { text: `${(v % 20) + 1}·${Math.floor(v / 20) + 1}` };
    }
  }
}

function Pill({ cx, info }: { cx: number; info: ParamInfo }) {
  const y = BH - PILL_H / 2 + 6;
  return (
    <g className="pill" data-param="1">
      <rect x={cx - 22} y={y} width={44} height={PILL_H} rx={PILL_H / 2} fill="#fff" stroke="#2b2b3a" strokeOpacity={0.25} strokeWidth={1.5} />
      {info.color ? (
        <circle cx={cx} cy={y + PILL_H / 2} r={9} fill={info.color} stroke="#2b2b3a" strokeOpacity={0.3} />
      ) : (
        <text x={cx + (info.icon ? 6 : 0)} y={y + PILL_H / 2 + 5.5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#2b2b3a">
          {info.text}
        </text>
      )}
      {info.icon === 'note' && <path d={`M${cx - 18} ${y + 19} v-12 l8 -2 v10`} stroke="#3ccf6e" strokeWidth={2.5} fill="none" />}
      {info.icon === 'mic' && <rect x={cx - 19} y={y + 5} width={7} height={12} rx={3.5} fill="#3ccf6e" />}
      {info.icon === 'scene' && <rect x={cx - 21} y={y + 7} width={12} height={10} rx={2} fill="none" stroke="#ff5c5c" strokeWidth={2} />}
    </g>
  );
}

function BlockShape({ item, active, info, title }: { item: Item; active: boolean; info: ParamInfo | null; title: string }) {
  const def = BLOCKS[item.block.type];
  const col = CATEGORY_COLORS[def.category];
  const isRep = item.block.type === 'REPEAT';
  const d = isRep ? repeatPath(item.w, item.rise) : bodyPath(!!def.trigger, !!def.terminal);
  const iconX = isRep ? (REP_LEFT - 34) / 2 : (BW - 40) / 2;
  const iconY = isRep ? 8 : 6;
  const iconScale = isRep ? 0.85 : 1;
  return (
    <g transform={`translate(${item.x} 0)`} data-block-id={item.block.id} className={'block' + (active ? ' active' : '')}>
      <title>{title}</title>
      <path d={d} fill={col.fill} stroke={active ? '#fff' : col.stroke} strokeWidth={active ? 4 : 2} fillRule="evenodd" />
      {isRep && <rect x={2} y={-item.rise + 2} width={item.w - 4} height={REP_TOP - 8} rx={6} fill="#fff" opacity={0.15} />}
      <g transform={`translate(${iconX} ${iconY}) scale(${iconScale})`}>{ICONS[item.block.type](item.block.value)}</g>
      {info && <Pill cx={isRep ? REP_LEFT / 2 : BW / 2} info={info} />}
    </g>
  );
}

export interface ChainSvgProps {
  blocks: Block[];
  character?: Character;
  activeIds?: Set<string>;
  soundName: (id: string) => string;
  className?: string;
  /** Подсветка места вставки: x внутри цепочки */
  ghostX?: number | null;
}

export const ChainSvg = memo(function ChainSvg({ blocks, character, activeIds, soundName, className, ghostX }: ChainSvgProps) {
  const t = useT();
  const lay = layoutChain(blocks);
  const w = lay.width + TAB + 6;
  const h = lay.rise + TOTAL_H + 6;
  return (
    <svg
      className={className}
      width={w}
      height={h}
      viewBox={`-2 ${-lay.rise - 2} ${w} ${h}`}
      style={{ marginTop: -lay.rise - 2, marginLeft: -2, display: 'block', overflow: 'visible' }}
    >
      {lay.items.map((it) => (
        <BlockShape
          key={it.block.id}
          item={it}
          active={!!activeIds?.has(it.block.id)}
          info={paramInfo(it.block, character, soundName)}
          title={t('block.' + it.block.type)}
        />
      ))}
      {ghostX != null && <rect x={ghostX - 4} y={-6} width={8} height={BH + 12} rx={4} fill="#fff" stroke="#ffd23f" strokeWidth={3} className="snap-mark" />}
    </svg>
  );
});

/** Одиночный блок (палитра, справочник) */
export function SingleBlock({ type, value, size = 1 }: { type: Block['type']; value?: number | string; size?: number }) {
  const def = BLOCKS[type];
  const col = CATEGORY_COLORS[def.category];
  const isRep = type === 'REPEAT';
  const w = BW + TAB + 4;
  return (
    <svg width={w * size} height={(BH + 4) * size} viewBox={`-2 -2 ${w} ${BH + 4}`} style={{ display: 'block' }}>
      {isRep ? (
        <>
          <path d={bodyPath(false, false)} fill={col.fill} stroke={col.stroke} strokeWidth={2} />
          <path d={`M ${BW - 16} ${BH} V 22 H 30`} fill="none" stroke="#fff" strokeWidth={3} strokeOpacity={0.5} strokeLinecap="round" />
          <g transform={`translate(4 10) scale(0.85)`}>{ICONS.REPEAT()}</g>
        </>
      ) : (
        <>
          <path d={bodyPath(!!def.trigger, !!def.terminal)} fill={col.fill} stroke={col.stroke} strokeWidth={2} />
          <g transform={`translate(${(BW - 40) / 2} 10)`}>{ICONS[type](value)}</g>
        </>
      )}
    </svg>
  );
}

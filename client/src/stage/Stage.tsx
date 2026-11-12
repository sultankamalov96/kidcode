import { useRef, useState } from 'react';
import type { Character, StageText } from '../model/types';
import { GRID_H, GRID_W, allFrames } from '../model/types';
import { imageUrl } from '../library';
import { useActiveScene, useProject } from '../store/project';
import { setCharacterStart, updateText } from '../store/actions';
import { useUi } from '../store/ui';
import { interp, useRuntimeVersion } from './runtime';
import { unlockAudio } from '../audio';

export const CELL = 24;
export const STAGE_W = GRID_W * CELL; // 480
export const STAGE_H = GRID_H * CELL; // 360
const TEXT_SIZES = { small: 16, medium: 26, large: 40 };

interface DragInfo {
  kind: 'char' | 'text';
  id: string;
  pointerId: number;
  startX: number;
  startY: number;
  offX: number;
  offY: number;
  moved: boolean;
  x: number;
  y: number;
}

function toSvg(svg: SVGSVGElement, clientX: number, clientY: number) {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const m = svg.getScreenCTM();
  if (!m) return { x: 0, y: 0 };
  const r = pt.matrixTransform(m.inverse());
  return { x: r.x, y: r.y };
}

function Bubble({ text, x, y }: { text: string; x: number; y: number }) {
  // Простой перенос по словам
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 18 && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  const w = Math.max(40, Math.min(200, Math.max(...lines.map((l) => l.length)) * 8.5 + 20));
  const h = lines.length * 18 + 14;
  const bx = Math.min(STAGE_W - w - 2, Math.max(2, x - w / 2));
  const by = Math.max(2, y - h - 12);
  return (
    <g className="bubble" pointerEvents="none">
      <rect x={bx} y={by} width={w} height={h} rx={12} fill="#fff" stroke="#2b2b3a" strokeWidth={2} />
      <path d={`M${x - 6} ${by + h - 1} L${x} ${by + h + 10} L${x + 6} ${by + h - 1}`} fill="#fff" stroke="#2b2b3a" strokeWidth={2} />
      <rect x={x - 5} y={by + h - 4} width={10} height={4} fill="#fff" />
      {lines.map((l, i) => (
        <text key={i} x={bx + w / 2} y={by + 22 + i * 18} textAnchor="middle" fontSize={15} fontWeight={700} fill="#2b2b3a">
          {l}
        </text>
      ))}
    </g>
  );
}

function Grid() {
  const lines = [];
  for (let i = 1; i < GRID_W; i++) lines.push(<line key={'v' + i} x1={i * CELL} y1={0} x2={i * CELL} y2={STAGE_H} />);
  for (let j = 1; j < GRID_H; j++) lines.push(<line key={'h' + j} x1={0} y1={j * CELL} x2={STAGE_W} y2={j * CELL} />);
  const nums = [];
  for (let i = 0; i < GRID_W; i++)
    nums.push(<text key={'x' + i} x={i * CELL + CELL / 2} y={STAGE_H - 4} textAnchor="middle">{i + 1}</text>);
  for (let j = 0; j < GRID_H; j++)
    nums.push(<text key={'y' + j} x={4} y={j * CELL + CELL / 2 + 4}>{j + 1}</text>);
  return (
    <g className="grid" pointerEvents="none">
      <g stroke="#2b2b3a" strokeOpacity={0.18} strokeWidth={1}>{lines}</g>
      <g fontSize={9} fontWeight={700} fill="#2b2b3a" fillOpacity={0.6}>{nums}</g>
    </g>
  );
}

export function Stage({ presentation = false }: { presentation?: boolean }) {
  useRuntimeVersion();
  const scene = useActiveScene();
  const selected = useProject((s) => s.selectedCharId);
  const select = useProject((s) => s.select);
  const showGrid = useUi((s) => s.showGrid);
  const running = useUi((s) => s.running);
  const openModal = useUi((s) => s.open);
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragInfo | null>(null);

  const bg = imageUrl(scene.background);

  const onDown = (e: React.PointerEvent, kind: 'char' | 'text', id: string, cx: number, cy: number) => {
    e.stopPropagation();
    unlockAudio();
    const svg = svgRef.current!;
    const p = toSvg(svg, e.clientX, e.clientY);
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setDrag({ kind, id, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, offX: p.x - cx, offY: p.y - cy, moved: false, x: cx, y: cy });
  };

  const onMove = (e: React.PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const moved = drag.moved || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5;
    // Во время игры персонажей не таскаем: касание запускает скрипты
    if (!moved || (drag.kind === 'char' && running) || presentation) return;
    const p = toSvg(svgRef.current!, e.clientX, e.clientY);
    setDrag({ ...drag, moved, x: p.x - drag.offX, y: p.y - drag.offY });
  };

  const onUp = (e: React.PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (drag.moved && !(drag.kind === 'char' && running) && !presentation) {
      const x = Math.min(STAGE_W - 1, Math.max(0, drag.x));
      const y = Math.min(STAGE_H - 1, Math.max(0, drag.y));
      if (drag.kind === 'char') setCharacterStart(drag.id, x / CELL - 0.5, y / CELL - 0.5);
      else updateText(drag.id, { x: x / CELL, y: y / CELL });
    } else if (drag.kind === 'char') {
      if (!presentation) select(drag.id);
      interp.tap(drag.id);
    } else if (!presentation) {
      openModal('text', drag.id);
    }
    setDrag(null);
  };

  const renderChar = (c: Character) => {
    const s = interp.sprites.get(c.id);
    if (!s) return null;
    const url = imageUrl(allFrames(c)[s.frame] ?? c.image);
    let cx = (s.x + 0.5) * CELL;
    let cy = (s.y + 0.5 - s.hop) * CELL;
    if (drag?.kind === 'char' && drag.id === c.id && drag.moved && !running) {
      cx = drag.x;
      cy = drag.y;
    }
    const w = s.w * CELL;
    const h = s.h * CELL;
    const k = s.scale / 100;
    const isSel = c.id === selected && !running && !presentation;
    return (
      <g
        key={c.id}
        transform={`translate(${cx} ${cy})`}
        opacity={s.opacity}
        className={'sprite' + (isSel ? ' selected' : '')}
        style={{ display: s.opacity <= 0 && !s.visible ? 'none' : undefined }}
        onPointerDown={(e) => onDown(e, 'char', c.id, cx, cy)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => setDrag(null)}
      >
        <g transform={`rotate(${s.angle}) scale(${k})`}>
          {isSel && <rect x={-w / 2 - 4} y={-h / 2 - 4} width={w + 8} height={h + 8} rx={8} className="sel-box" />}
          {url ? (
            <image href={url} x={-w / 2} y={-h / 2} width={w} height={h} preserveAspectRatio="xMidYMid meet" />
          ) : (
            <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="#ddd" />
          )}
        </g>
      </g>
    );
  };

  const renderText = (tx: StageText) => {
    let x = tx.x * CELL;
    let y = tx.y * CELL;
    if (drag?.kind === 'text' && drag.id === tx.id && drag.moved) {
      x = drag.x;
      y = drag.y;
    }
    const outline = tx.color === '#ffffff' ? '#2b2b3a' : '#ffffff';
    return (
      <text
        key={tx.id}
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={TEXT_SIZES[tx.size]}
        fontWeight={800}
        fill={tx.color}
        stroke={outline}
        strokeWidth={3}
        paintOrder="stroke"
        className="stage-text"
        onPointerDown={(e) => onDown(e, 'text', tx.id, x, y)}
        onPointerMove={onMove}
        onPointerUp={onUp}
      >
        {tx.text}
      </text>
    );
  };

  return (
    <div className="stage-box">
      <svg ref={svgRef} className="stage" viewBox={`0 0 ${STAGE_W} ${STAGE_H}`} role="img" aria-label="stage">
        <rect width={STAGE_W} height={STAGE_H} fill="#fff" />
        {bg && <image href={bg} width={STAGE_W} height={STAGE_H} preserveAspectRatio="xMidYMid slice" />}
        {showGrid && !presentation && <Grid />}
        {scene.texts.map(renderText)}
        {scene.characters.map(renderChar)}
        {scene.characters.map((c) => {
          const s = interp.sprites.get(c.id);
          if (!s || !s.say || !s.visible) return null;
          const top = (s.y + 0.5 - s.hop - (s.h * s.scale) / 200) * CELL;
          return <Bubble key={'b' + c.id} text={s.say} x={(s.x + 0.5) * CELL} y={top} />;
        })}
      </svg>
    </div>
  );
}

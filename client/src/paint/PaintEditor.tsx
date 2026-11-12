// Графический редактор. Canvas 2D, результат — PNG с прозрачным фоном.
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { useUi, type PaintTarget } from '../store/ui';
import { addCharacter, setBackground, setFrame } from '../store/actions';
import { Icon } from '../ui/Icon';
import { loadImage } from '../storage/images';
import { floodFill } from './fill';
import { STAMPS, STAMP_SIZES } from './stamps';
import { MAX_CHARACTERS } from '../model/types';

export const PAINT_COLORS = [
  '#000000', '#5c5c66', '#9e9e9e', '#ffffff', '#7a3e00', '#c48a5a', '#f2c9a0', '#ffccbc',
  '#e53935', '#ff7043', '#fb8c00', '#ffd23f', '#fff176', '#c0ca33', '#43a047', '#1b5e20',
  '#26a69a', '#4fc3f7', '#1e88e5', '#283593', '#7e57c2', '#ab47bc', '#ec407a', '#f8bbd0',
];
export const WIDTHS = [3, 8, 16, 32];
const HISTORY = 30;

type Tool = 'brush' | 'eraser' | 'fill' | 'stamp' | 'line' | 'rect' | 'circle' | 'triangle' | 'select';

interface Floating {
  img: HTMLCanvasElement;
  x: number; // центр
  y: number;
  w: number;
  h: number;
  angle: number;
}

type Gesture =
  | { kind: 'draw'; lastX: number; lastY: number }
  | { kind: 'shape'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'marquee'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'move'; dx: number; dy: number }
  | { kind: 'resize'; ratio: number }
  | { kind: 'rotate' };

const HANDLE = 14;

export function PaintEditor({ target }: { target: PaintTarget }) {
  const t = useT();
  const ui = useUi();
  const isBg = target.kind === 'background';
  const W = 480;
  const H = isBg ? 360 : 480;

  const mainRef = useRef<HTMLCanvasElement>(null);
  const overRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<Tool>('brush');
  const [color, setColor] = useState('#000000');
  const [width, setWidth] = useState(1);
  const [filled, setFilled] = useState(false);
  const [stamp, setStamp] = useState(STAMPS[0].id);
  const past = useRef<ImageData[]>([]);
  const future = useRef<ImageData[]>([]);
  const [, force] = useState(0);
  const floating = useRef<Floating | null>(null);
  const gesture = useRef<Gesture | null>(null);

  const ctx = () => mainRef.current!.getContext('2d', { willReadFrequently: true })!;
  const octx = () => overRef.current!.getContext('2d')!;

  const snapshot = () => {
    past.current.push(ctx().getImageData(0, 0, W, H));
    if (past.current.length > HISTORY) past.current.shift();
    future.current = [];
    force((n) => n + 1);
  };

  // Начальная картинка
  useEffect(() => {
    const c = ctx();
    c.clearRect(0, 0, W, H);
    if (isBg) {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, W, H);
    }
    if (target.initial) {
      loadImage(target.initial).then((img) => {
        const k = Math.min(W / img.naturalWidth, H / img.naturalHeight) * (isBg ? 1 : 0.9);
        const w = img.naturalWidth * k;
        const h = img.naturalHeight * k;
        c.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      }).catch(() => {});
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ───── Выделение ─────
  const drawOverlay = () => {
    const o = octx();
    o.clearRect(0, 0, W, H);
    const g = gesture.current;
    const f = floating.current;
    if (f) {
      o.save();
      o.translate(f.x, f.y);
      o.rotate(f.angle);
      o.drawImage(f.img, -f.w / 2, -f.h / 2, f.w, f.h);
      o.setLineDash([6, 4]);
      o.strokeStyle = '#4f7cff';
      o.lineWidth = 2;
      o.strokeRect(-f.w / 2, -f.h / 2, f.w, f.h);
      o.setLineDash([]);
      o.fillStyle = '#4f7cff';
      o.fillRect(f.w / 2 - HANDLE / 2, f.h / 2 - HANDLE / 2, HANDLE, HANDLE);
      o.beginPath();
      o.arc(0, -f.h / 2 - 24, HANDLE / 2 + 2, 0, Math.PI * 2);
      o.fill();
      o.beginPath();
      o.moveTo(0, -f.h / 2);
      o.lineTo(0, -f.h / 2 - 18);
      o.stroke();
      o.restore();
    }
    if (g?.kind === 'marquee') {
      o.setLineDash([6, 4]);
      o.strokeStyle = '#4f7cff';
      o.lineWidth = 2;
      o.strokeRect(g.x0, g.y0, g.x1 - g.x0, g.y1 - g.y0);
      o.setLineDash([]);
    }
    if (g?.kind === 'shape') drawShape(o, g.x0, g.y0, g.x1, g.y1);
  };

  const commitFloating = () => {
    const f = floating.current;
    if (!f) return;
    const c = ctx();
    c.save();
    c.translate(f.x, f.y);
    c.rotate(f.angle);
    c.drawImage(f.img, -f.w / 2, -f.h / 2, f.w, f.h);
    c.restore();
    floating.current = null;
    drawOverlay();
  };

  const deleteFloating = () => {
    floating.current = null;
    drawOverlay();
  };

  const liftSelection = (x0: number, y0: number, x1: number, y1: number) => {
    const x = Math.max(0, Math.round(Math.min(x0, x1)));
    const y = Math.max(0, Math.round(Math.min(y0, y1)));
    const w = Math.min(W - x, Math.round(Math.abs(x1 - x0)));
    const h = Math.min(H - y, Math.round(Math.abs(y1 - y0)));
    if (w < 4 || h < 4) return;
    snapshot();
    const img = document.createElement('canvas');
    img.width = w;
    img.height = h;
    img.getContext('2d')!.putImageData(ctx().getImageData(x, y, w, h), 0, 0);
    const c = ctx();
    if (isBg) {
      c.fillStyle = '#ffffff';
      c.fillRect(x, y, w, h);
    } else c.clearRect(x, y, w, h);
    floating.current = { img, x: x + w / 2, y: y + h / 2, w, h, angle: 0 };
  };

  // ───── Фигуры ─────
  const drawShape = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => {
    c.save();
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineWidth = WIDTHS[width];
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    if (tool === 'line') {
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    } else {
      if (tool === 'rect') c.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
      else if (tool === 'circle') c.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2);
      else if (tool === 'triangle') {
        c.moveTo((x0 + x1) / 2, Math.min(y0, y1));
        c.lineTo(Math.max(x0, x1), Math.max(y0, y1));
        c.lineTo(Math.min(x0, x1), Math.max(y0, y1));
        c.closePath();
      }
      if (filled) c.fill();
      else c.stroke();
    }
    c.restore();
  };

  // ───── Указатель ─────
  const pos = (e: React.PointerEvent) => {
    const r = overRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const inFloating = (x: number, y: number): 'body' | 'resize' | 'rotate' | null => {
    const f = floating.current;
    if (!f) return null;
    const cos = Math.cos(-f.angle);
    const sin = Math.sin(-f.angle);
    const lx = (x - f.x) * cos - (y - f.y) * sin;
    const ly = (x - f.x) * sin + (y - f.y) * cos;
    if (Math.hypot(lx - f.w / 2, ly - f.h / 2) < HANDLE + 4) return 'resize';
    if (Math.hypot(lx, ly + f.h / 2 + 24) < HANDLE + 4) return 'rotate';
    if (Math.abs(lx) <= f.w / 2 && Math.abs(ly) <= f.h / 2) return 'body';
    return null;
  };

  const onDown = (e: React.PointerEvent) => {
    overRef.current!.setPointerCapture(e.pointerId);
    const { x, y } = pos(e);
    if (tool === 'select') {
      const hit = inFloating(x, y);
      const f = floating.current;
      if (hit && f) {
        if (hit === 'body') gesture.current = { kind: 'move', dx: x - f.x, dy: y - f.y };
        else if (hit === 'resize') gesture.current = { kind: 'resize', ratio: f.w / f.h };
        else gesture.current = { kind: 'rotate' };
        return;
      }
      commitFloating();
      gesture.current = { kind: 'marquee', x0: x, y0: y, x1: x, y1: y };
      return;
    }
    commitFloating();
    if (tool === 'fill') {
      snapshot();
      const c = ctx();
      const data = c.getImageData(0, 0, W, H);
      floodFill(data, Math.floor(x), Math.floor(y), color);
      c.putImageData(data, 0, 0);
      return;
    }
    if (tool === 'stamp') {
      snapshot();
      drawStamp(ctx(), x, y);
      return;
    }
    if (tool === 'brush' || tool === 'eraser') {
      snapshot();
      gesture.current = { kind: 'draw', lastX: x, lastY: y };
      stroke(x, y, x + 0.01, y);
      return;
    }
    gesture.current = { kind: 'shape', x0: x, y0: y, x1: x, y1: y };
  };

  const drawStamp = (c: CanvasRenderingContext2D, x: number, y: number) => {
    const st = STAMPS.find((s) => s.id === stamp) ?? STAMPS[0];
    const size = STAMP_SIZES[width];
    const k = size / 100;
    c.save();
    c.translate(x - size / 2, y - size / 2);
    c.scale(k, k);
    const path = new Path2D(st.d);
    if (st.mode === 'fill') {
      c.fillStyle = color;
      c.fill(path, 'evenodd');
    } else {
      c.strokeStyle = color;
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.stroke(path);
    }
    c.restore();
  };

  const stroke = (x0: number, y0: number, x1: number, y1: number) => {
    const c = ctx();
    c.save();
    if (tool === 'eraser') {
      if (isBg) {
        c.strokeStyle = '#ffffff';
      } else {
        c.globalCompositeOperation = 'destination-out';
        c.strokeStyle = '#000';
      }
    } else c.strokeStyle = color;
    c.lineWidth = WIDTHS[width];
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
    c.restore();
  };

  const onMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    const { x, y } = pos(e);
    const f = floating.current;
    switch (g.kind) {
      case 'draw':
        stroke(g.lastX, g.lastY, x, y);
        g.lastX = x;
        g.lastY = y;
        return;
      case 'shape':
      case 'marquee':
        g.x1 = x;
        g.y1 = y;
        break;
      case 'move':
        if (f) { f.x = x - g.dx; f.y = y - g.dy; }
        break;
      case 'resize':
        if (f) {
          const cos = Math.cos(-f.angle);
          const sin = Math.sin(-f.angle);
          const lx = (x - f.x) * cos - (y - f.y) * sin;
          const ly = (x - f.x) * sin + (y - f.y) * cos;
          const s = Math.max(8, Math.max(Math.abs(lx) * 2, Math.abs(ly) * 2 * g.ratio));
          f.w = s;
          f.h = s / g.ratio;
        }
        break;
      case 'rotate':
        if (f) f.angle = Math.atan2(y - f.y, x - f.x) + Math.PI / 2;
        break;
    }
    drawOverlay();
  };

  const onUp = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g) return;
    if (g.kind === 'shape') {
      if (Math.hypot(g.x1 - g.x0, g.y1 - g.y0) > 2) {
        snapshot();
        drawShape(ctx(), g.x0, g.y0, g.x1, g.y1);
      }
    } else if (g.kind === 'marquee') {
      liftSelection(g.x0, g.y0, g.x1, g.y1);
    }
    drawOverlay();
  };

  // ───── Отмена ─────
  const undo = () => {
    commitFloating();
    const prev = past.current.pop();
    if (!prev) return;
    future.current.unshift(ctx().getImageData(0, 0, W, H));
    ctx().putImageData(prev, 0, 0);
    force((n) => n + 1);
  };
  const redo = () => {
    commitFloating();
    const next = future.current.shift();
    if (!next) return;
    past.current.push(ctx().getImageData(0, 0, W, H));
    ctx().putImageData(next, 0, 0);
    force((n) => n + 1);
  };
  const clearAll = () => {
    commitFloating();
    snapshot();
    const c = ctx();
    c.clearRect(0, 0, W, H);
    if (isBg) {
      c.fillStyle = '#ffffff';
      c.fillRect(0, 0, W, H);
    }
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && floating.current) {
        deleteFloating();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  // ───── Сохранение ─────
  const save = () => {
    commitFloating();
    const src = mainRef.current!;
    let out = src;
    let w = W;
    let h = H;
    if (!isBg) {
      // Обрезаем прозрачные края, чтобы размер персонажа на сцене был по рисунку
      const b = contentBounds(ctx().getImageData(0, 0, W, H));
      if (!b) {
        ui.closePaint();
        return;
      }
      const pad = 4;
      const x = Math.max(0, b.x - pad);
      const y = Math.max(0, b.y - pad);
      w = Math.min(W - x, b.w + pad * 2);
      h = Math.min(H - y, b.h + pad * 2);
      out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      out.getContext('2d')!.drawImage(src, x, y, w, h, 0, 0, w, h);
    }
    const data = out.toDataURL('image/png');
    if (target.kind === 'background') setBackground({ type: 'custom', data, w, h });
    else if (target.kind === 'character' && target.charId) setFrame(target.charId, target.frame ?? 0, { type: 'custom', data, w, h });
    else if (!addCharacter(t('paint.myDrawing'), { type: 'custom', data, w, h })) ui.showToast('toast.maxCharacters', 'error', { n: MAX_CHARACTERS });
    ui.closePaint();
  };

  const tools: Array<[Tool, string]> = [
    ['brush', 'brush'], ['eraser', 'eraser'], ['fill', 'fill'], ['stamp', 'stamp'], ['line', 'line'],
    ['rect', 'rect'], ['circle', 'circle'], ['triangle', 'triangle'], ['select', 'select'],
  ];

  return (
    <div className="paint" role="dialog" aria-modal="true" aria-label={t('paint.title')}>
      <div className="paint-top">
        <button className="btn" onClick={() => ui.ask({ text: t('confirm.discardDrawing'), icon: 'brush', onYes: ui.closePaint })}>
          <Icon name="close" /> {t('common.cancel')}
        </button>
        <div className="row">
          <button className="icon-btn" onClick={undo} disabled={!past.current.length} aria-label={t('workspace.undo')} title={t('workspace.undo')}><Icon name="undo" /></button>
          <button className="icon-btn" onClick={redo} disabled={!future.current.length} aria-label={t('workspace.redo')} title={t('workspace.redo')}><Icon name="redo" /></button>
          <button className="icon-btn danger" onClick={clearAll} aria-label={t('paint.clear')} title={t('paint.clear')}><Icon name="trash" /></button>
        </div>
        <button className="btn primary" onClick={save}><Icon name="check" /> {t('common.save')}</button>
      </div>
      <div className="paint-main">
        <div className="paint-tools">
          {tools.map(([id, icon]) => (
            <button
              key={id}
              className={'tool' + (tool === id ? ' on' : '')}
              onClick={() => { if (id !== 'select') commitFloating(); setTool(id); }}
              title={t('paint.' + id)}
              aria-label={t('paint.' + id)}
              aria-pressed={tool === id}
            >
              <Icon name={icon} size={28} />
            </button>
          ))}
        </div>
        <div className={'paint-canvas' + (isBg ? ' bg' : '')} style={{ aspectRatio: `${W} / ${H}` }}>
          <canvas ref={mainRef} width={W} height={H} />
          <canvas
            ref={overRef}
            width={W}
            height={H}
            className={'over tool-' + tool}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />
        </div>
        <div className="paint-side">
          {tool === 'select' ? (
            <div className="sel-tools">
              <p className="muted small">{t('paint.selectHint')}</p>
              <button className="btn danger" onClick={deleteFloating}><Icon name="trash" /> {t('paint.deleteSelection')}</button>
            </div>
          ) : (
            <>
              {tool === 'stamp' && (
                <div className="stamps">
                  {STAMPS.map((s) => (
                    <button key={s.id} className={'tool stamp' + (s.id === stamp ? ' on' : '')} onClick={() => setStamp(s.id)} title={t('stamp.' + s.id)} aria-label={t('stamp.' + s.id)}>
                      <svg viewBox="-6 -6 112 112" width="40" height="40" aria-hidden="true">
                        <path d={s.d} fill={s.mode === 'fill' ? color : 'none'} fillRule="evenodd" stroke={s.mode === 'stroke' ? color : 'none'} strokeWidth={8} strokeLinecap="round" />
                      </svg>
                    </button>
                  ))}
                </div>
              )}
              {tool !== 'fill' && (
                <div className="widths">
                  {WIDTHS.map((w, i) => (
                    <button key={w} className={'width' + (i === width ? ' on' : '')} onClick={() => setWidth(i)} aria-label={String(w)}>
                      <span style={{ width: Math.max(4, w), height: Math.max(4, w) }} />
                    </button>
                  ))}
                </div>
              )}
              {['rect', 'circle', 'triangle'].includes(tool) && (
                <div className="row">
                  <button className={'tool' + (!filled ? ' on' : '')} onClick={() => setFilled(false)} title={t('paint.outline')} aria-label={t('paint.outline')}><Icon name={tool} /></button>
                  <button className={'tool' + (filled ? ' on' : '')} onClick={() => setFilled(true)} title={t('paint.filled')} aria-label={t('paint.filled')}><Icon name={tool} filled /></button>
                </div>
              )}
              {tool !== 'eraser' && (
                <div className="paint-colors">
                  {PAINT_COLORS.map((c) => (
                    <button key={c} className={'swatch' + (c === color ? ' on' : '')} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function contentBounds(d: ImageData): { x: number; y: number; w: number; h: number } | null {
  let x0 = d.width, y0 = d.height, x1 = -1, y1 = -1;
  for (let y = 0; y < d.height; y++) {
    for (let x = 0; x < d.width; x++) {
      if (d.data[(y * d.width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

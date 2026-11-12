// Конфетти и звук «Победа», когда ребёнок впервые запускает свою программу в этом проекте.
import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { useT } from '../i18n';
import { activeScene, useProject } from '../store/project';
import { playLibrarySound } from '../audio';

const useCelebration = create<{ show: number }>(() => ({ show: 0 }));
const celebrated = new Set<number>();

/** Вызывается при нажатии зелёного флага */
export function maybeCelebrate() {
  const st = useProject.getState();
  if (celebrated.has(st.loadId)) return;
  // Своя программа: ребёнок что-то менял, и в сцене есть скрипт «по флагу» хотя бы с одним действием
  if (st.past.length === 0) return;
  const has = activeScene(st.project).characters.some((c) =>
    c.scripts.some((s) => s.blocks[0]?.type === 'START_FLAG' && s.blocks.length >= 2));
  if (!has) return;
  celebrated.add(st.loadId);
  playLibrarySound('win');
  useCelebration.setState({ show: Date.now() });
}

const COLORS = ['#ffd23f', '#4f9dff', '#a66cff', '#3ccf6e', '#ff9f43', '#ff5c5c'];

export function Celebration() {
  const t = useT();
  const show = useCelebration((s) => s.show);
  useEffect(() => {
    if (!show) return;
    const h = setTimeout(() => useCelebration.setState({ show: 0 }), 3200);
    return () => clearTimeout(h);
  }, [show]);
  const pieces = useMemo(
    () => Array.from({ length: 90 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.6,
      dur: 1.8 + Math.random() * 1.2,
      color: COLORS[i % COLORS.length],
      rot: Math.random() * 360,
      round: i % 3 === 0,
    })),
    [show], // eslint-disable-line react-hooks/exhaustive-deps
  );
  if (!show) return null;
  return (
    <div className="celebrate" aria-live="polite">
      {pieces.map((p, i) => (
        <span
          key={i}
          className={'confetti' + (p.round ? ' round' : '')}
          style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, transform: `rotate(${p.rot}deg)` }}
        />
      ))}
      <div className="celebrate-text">{t('celebrate.text')}</div>
    </div>
  );
}

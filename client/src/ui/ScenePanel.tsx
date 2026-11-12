import { useRef, useState } from 'react';
import type { Scene } from '../model/types';
import { MAX_SCENES } from '../model/types';
import { useT } from '../i18n';
import { useProject } from '../store/project';
import { addScene, deleteScene, moveScene, setActiveScene } from '../store/actions';
import { useUi } from '../store/ui';
import { characterSize, imageUrl } from '../library';
import { Icon } from './Icon';

export function SceneThumb({ scene }: { scene: Scene }) {
  const bg = imageUrl(scene.background);
  return (
    <svg viewBox="0 0 480 360" className="scene-thumb" aria-hidden="true">
      <rect width="480" height="360" fill="#fff" />
      {bg && <image href={bg} width="480" height="360" preserveAspectRatio="xMidYMid slice" />}
      {scene.characters.map((c) => {
        if (!c.start.visible) return null;
        const url = imageUrl(c.image);
        const s = characterSize(c);
        const k = c.start.scale / 100;
        const w = s.w * 24 * k;
        const h = s.h * 24 * k;
        return url ? (
          <image key={c.id} href={url} x={(c.start.x + 0.5) * 24 - w / 2} y={(c.start.y + 0.5) * 24 - h / 2} width={w} height={h} />
        ) : null;
      })}
    </svg>
  );
}

export function ScenePanel() {
  const t = useT();
  const scenes = useProject((s) => s.project.scenes);
  const active = useProject((s) => s.project.activeSceneId);
  const ui = useUi();
  const [drag, setDrag] = useState<{ from: number; over: number; pointerId: number; y0: number; moved: boolean } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const indexAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest('[data-scene-index]') as HTMLElement | null;
    return el ? Number(el.dataset.sceneIndex) : null;
  };

  return (
    <aside className="panel scenes" aria-label={t('scenes.title')}>
      <div className="scene-list" ref={listRef}>
        {scenes.map((s, i) => (
          <div
            key={s.id}
            data-scene-index={i}
            className={'scene-card' + (s.id === active ? ' on' : '') + (drag?.moved && drag.over === i ? ' drop-hot' : '')}
            onPointerDown={(e) => {
              (e.currentTarget as Element).setPointerCapture(e.pointerId);
              setDrag({ from: i, over: i, pointerId: e.pointerId, y0: e.clientY, moved: false });
            }}
            onPointerMove={(e) => {
              if (!drag || drag.pointerId !== e.pointerId) return;
              const moved = drag.moved || Math.abs(e.clientY - drag.y0) > 8;
              const over = indexAt(e.clientX, e.clientY) ?? drag.over;
              if (moved !== drag.moved || over !== drag.over) setDrag({ ...drag, moved, over });
            }}
            onPointerUp={() => {
              if (!drag) return;
              if (drag.moved) moveScene(drag.from, drag.over);
              else setActiveScene(s.id);
              setDrag(null);
            }}
            onPointerCancel={() => setDrag(null)}
          >
            <SceneThumb scene={s} />
            <span className="scene-num">{i + 1}</span>
            {s.id === active && scenes.length > 1 && (
              <button
                className="mini danger scene-del"
                title={t('scenes.delete')}
                aria-label={t('scenes.delete')}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  ui.ask({ text: t('confirm.deleteScene', { n: i + 1 }), icon: 'trash', onYes: () => deleteScene(s.id) });
                }}
              >
                <Icon name="trash" size={16} />
              </button>
            )}
          </div>
        ))}
        {scenes.length < MAX_SCENES && (
          <button className="add-btn scene-add" onClick={() => addScene()} title={t('scenes.add')} aria-label={t('scenes.add')}>
            <Icon name="plus" size={28} />
          </button>
        )}
      </div>
    </aside>
  );
}

import { memo, useCallback, useSyncExternalStore } from 'react';
import type { Character, Script } from '../model/types';
import { findPath } from '../model/tree';
import { useProject, useSelectedChar } from '../store/project';
import { clearScripts } from '../store/actions';
import { useUi } from '../store/ui';
import { useLang, useT } from '../i18n';
import { getSound, libName } from '../library';
import { interp } from '../stage/runtime';
import { ChainSvg } from './BlockSvg';
import { beginPointer, registerWorkspace, useDrag } from './drag';
import { layoutChain } from './layout';
import { Icon } from '../ui/Icon';

// Ключ подсвеченных блоков меняется редко — перерисовываем только тогда
let activeKey = '';
let activeSet = new Set<string>();
const activeListeners = new Set<() => void>();
function pollActive() {
  const s = interp.activeBlocks();
  const k = [...s].sort().join(',');
  if (k !== activeKey) {
    activeKey = k;
    activeSet = s;
    activeListeners.forEach((l) => l());
  }
  requestAnimationFrame(pollActive);
}
if (typeof window !== 'undefined') requestAnimationFrame(pollActive);

function useActive(): Set<string> {
  return useSyncExternalStore(
    (cb) => {
      activeListeners.add(cb);
      return () => activeListeners.delete(cb);
    },
    () => activeSet,
  );
}

export function useSoundName() {
  const lang = useLang((s) => s.lang);
  return useCallback((id: string) => libName(getSound(id)?.names, lang), [lang]);
}

const ScriptView = memo(function ScriptView({
  script, character, active, ghostX, soundName,
}: {
  script: Script;
  character: Character;
  active: Set<string>;
  ghostX: number | null;
  soundName: (id: string) => string;
}) {
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    const g = target.closest('[data-block-id]') as SVGGElement | null;
    if (!g) return;
    const path = findPath(script.blocks, g.dataset.blockId!);
    if (!path) return;
    const param = !!target.closest('[data-param]');
    const gr = g.getBoundingClientRect();
    const baseTop = e.currentTarget.getBoundingClientRect().top;
    // Левый край блока: у «Повторить» скобка начинается там же, где тело
    beginPointer(e, { kind: 'workspace', charId: character.id, scriptId: script.id, path, param }, { left: gr.left + 2, top: baseTop });
  };
  return (
    <div className="script" style={{ left: script.x, top: script.y }} onPointerDown={onPointerDown}>
      <ChainSvg blocks={script.blocks} character={character} activeIds={active} soundName={soundName} ghostX={ghostX} />
    </div>
  );
});

export function Workspace() {
  const t = useT();
  const ch = useSelectedChar();
  const snap = useDrag((s) => s.snap);
  const active = useActive();
  const soundName = useSoundName();
  const undo = useProject((s) => s.undo);
  const redo = useProject((s) => s.redo);
  const canUndo = useProject((s) => s.past.length > 0);
  const canRedo = useProject((s) => s.future.length > 0);
  const ask = useUi((s) => s.ask);

  // Размер холста — по самому дальнему скрипту
  let maxX = 0;
  let maxY = 0;
  for (const s of ch?.scripts ?? []) {
    maxX = Math.max(maxX, s.x + layoutChain(s.blocks).width + 200);
    maxY = Math.max(maxY, s.y + 160);
  }

  return (
    <div className="workspace">
      <div className="ws-scroll">
        <div className="ws-content" ref={registerWorkspace} style={{ minWidth: maxX, minHeight: maxY }}>
          {ch?.scripts.map((s) => (
            <ScriptView
              key={s.id}
              script={s}
              character={ch}
              active={active}
              ghostX={snap?.scriptId === s.id ? snap.localX : null}
              soundName={soundName}
            />
          ))}
          {ch && ch.scripts.length === 0 && <div className="ws-hint">{t('workspace.hint')}</div>}
        </div>
      </div>
      <div className="ws-tools">
        <button className="icon-btn" title={t('workspace.undo')} aria-label={t('workspace.undo')} disabled={!canUndo} onClick={undo}>
          <Icon name="undo" />
        </button>
        <button className="icon-btn" title={t('workspace.redo')} aria-label={t('workspace.redo')} disabled={!canRedo} onClick={redo}>
          <Icon name="redo" />
        </button>
        <button
          className="icon-btn danger"
          title={t('workspace.clear')}
          aria-label={t('workspace.clear')}
          disabled={!ch || ch.scripts.length === 0}
          onClick={() => ch && ask({ text: t('confirm.clearScripts'), icon: 'trash', onYes: () => clearScripts(ch.id) })}
        >
          <Icon name="trash" />
        </button>
      </div>
    </div>
  );
}

/** Перетаскиваемая цепочка под пальцем */
export function DragLayer() {
  const d = useDrag();
  const ch = useSelectedChar();
  const soundName = useSoundName();
  if (!d.chain) return null;
  return (
    <div
      className={'drag-layer' + (d.overPalette ? ' to-trash' : '') + (d.overChar ? ' to-copy' : '')}
      style={{ left: d.x - d.grabX, top: d.y - d.grabY }}
    >
      <ChainSvg blocks={d.chain} character={ch} soundName={soundName} />
    </div>
  );
}

// Проигрыватель образца для режима «Повтори»: свой интерпретатор, сцена на canvas, блоки не видны.
import { useEffect, useRef, useState } from 'react';
import { Modal } from './Modal';
import { Icon, FlagIcon } from './Icon';
import { useT } from '../i18n';
import { useRepeat } from '../app/repeat';
import { Interpreter } from '../interpreter';
import { audioPort, unlockAudio } from '../audio';
import { characterSize } from '../library';
import { drawScene, preloadScenes } from '../stage/canvasRender';
import type { Project } from '../model/types';

const W = 720;

function Player({ sample }: { sample: Project }) {
  const t = useT();
  const canvas = useRef<HTMLCanvasElement>(null);
  const ip = useRef<Interpreter | null>(null);
  const sceneIdx = useRef(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const it = new Interpreter({
      getProject: () => sample,
      audio: audioPort,
      sizeOf: characterSize,
      onSceneChange: (id) => { sceneIdx.current = Math.max(0, sample.scenes.findIndex((s) => s.id === id)); },
    });
    ip.current = it;
    const start = sample.scenes.findIndex((s) => s.id === sample.activeSceneId);
    sceneIdx.current = Math.max(0, start);
    it.setScene(sample.scenes[sceneIdx.current]);
    let raf = 0;
    let last = 0;
    const g = canvas.current!.getContext('2d')!;
    const loop = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      if (it.isRunning()) it.step(dt);
      drawScene(g, sample.scenes[sceneIdx.current], it.sprites, W);
      raf = requestAnimationFrame(loop);
    };
    void preloadScenes(sample.scenes).then(() => {
      setReady(true);
      it.greenFlag();
      raf = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(raf);
      it.stopAll();
    };
  }, [sample]);

  const restart = () => {
    unlockAudio();
    const it = ip.current!;
    const start = Math.max(0, sample.scenes.findIndex((s) => s.id === sample.activeSceneId));
    sceneIdx.current = start;
    it.setScene(sample.scenes[start]);
    it.greenFlag();
  };

  // Касание персонажа в образце тоже работает: по нему запускаются его скрипты «по касанию»
  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    unlockAudio();
    const it = ip.current;
    if (!it) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 20;
    const y = ((e.clientY - r.top) / r.height) * 15;
    const hit = [...it.sprites.values()].reverse().find((s) => {
      const k = s.scale / 200;
      return s.visible && Math.abs(s.x + 0.5 - x) < s.w * k && Math.abs(s.y + 0.5 - s.hop - y) < s.h * k;
    });
    if (hit) it.tap(hit.id);
  };

  return (
    <div className="sample">
      <canvas ref={canvas} width={W} height={W * 0.75} onPointerDown={onTap} className="sample-canvas" />
      {!ready && <p className="muted">{t('common.loading')}</p>}
      <div className="row center">
        <button className="btn big primary" onClick={restart}><FlagIcon size={26} /> {t('repeat.again')}</button>
        <button className="btn big" onClick={() => { ip.current?.stopAll(); }}><Icon name="stop" filled /> {t('top.stop')}</button>
      </div>
    </div>
  );
}

export function SamplePlayer() {
  const t = useT();
  const { sample, playerOpen } = useRepeat();
  if (!sample || !playerOpen) return null;
  return (
    <Modal title={t('repeat.sampleTitle')} onClose={() => useRepeat.setState({ playerOpen: false })} wide>
      <p className="muted small">{t('repeat.hint')}</p>
      <Player sample={sample} />
    </Modal>
  );
}

/** Кнопка «Образец» в верхней панели, пока идёт задание */
export function SampleButton() {
  const t = useT();
  const sample = useRepeat((s) => s.sample);
  if (!sample) return null;
  return (
    <button className="tb-btn sample-btn" onClick={() => useRepeat.setState({ playerOpen: true })} title={t('repeat.show')} aria-label={t('repeat.show')}>
      <Icon name="eye" />
      <span className="tb-label always">{t('repeat.show')}</span>
    </button>
  );
}

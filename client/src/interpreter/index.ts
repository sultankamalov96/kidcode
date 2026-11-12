// Интерпретатор скриптов. Не зависит от React и DOM: время идёт только через step(dt).
// Каждый скрипт — генератор, который отдаёт управление раз в кадр.

import type { Block, Character, Project, Scene, Script } from '../model/types';
import { GRID_H, GRID_W } from '../model/types';
import { isTrigger } from '../model/blocks';

/** Длительность одной клетки или поворота на 30° на обычной скорости, с. */
export const STEP_TIME = 0.25;
export const SPEED_FACTORS = [2, 1, 0.5] as const; // медленно, обычно, быстро
export const SAY_TIME = 2;
export const FADE_TIME = 0.3;
export const SIZE_STEP_TIME = 0.1;
export const MIN_SCALE = 25;
export const MAX_SCALE = 400;
export const COLLISION_SHRINK = 0.2;

export interface SpriteState {
  id: string;
  x: number;
  y: number;
  /** Смещение прыжка вверх, клетки (≥0) */
  hop: number;
  angle: number;
  scale: number;
  visible: boolean;
  opacity: number;
  say: string | null;
  /** Текущий кадр анимации */
  frame: number;
  /** Сколько раз по персонажу нажали (для блока «Ждать касания») */
  taps: number;
  /** Размер картинки при масштабе 100 %, клетки */
  w: number;
  h: number;
}

export interface SoundHandle {
  isDone(): boolean;
  stop(): void;
}

export interface AudioPort {
  playLibrary(soundId: string): SoundHandle | null;
  playRecording(characterId: string, recordingId: string, dataUrl: string): SoundHandle | null;
  stopAll(): void;
}

export interface InterpreterOptions {
  getProject: () => Project;
  audio?: AudioPort;
  /** Размер персонажа в клетках при масштабе 100 % */
  sizeOf?: (c: Character) => { w: number; h: number };
  /** Вызывается, когда блок «Перейти к сцене» открыл другую сцену */
  onSceneChange?: (sceneId: string) => void;
  /** Источник случайности (в тестах подменяется) */
  random?: () => number;
}

interface Thread {
  key: string; // characterId:scriptId
  charId: string;
  scriptId: string;
  gen: Generator<void, void, void>;
  current: string | null;
  speed: number;
  frames: number;
  done: boolean;
}

type Gen = Generator<void, void, void>;

const mod = (a: number, n: number) => ((a % n) + n) % n;

export class Interpreter {
  sprites = new Map<string, SpriteState>();
  private threads: Thread[] = [];
  private pendingStarts: Array<{ ch: Character; script: Script }> = [];
  private pendingScene: number | null = null;
  private touching = new Set<string>();
  private dt = 0;
  private scene: Scene | null = null;
  /** Сколько раз менялось состояние — для дешёвой перерисовки */
  version = 0;
  time = 0;

  constructor(private opts: InterpreterOptions) {}

  // ───────────── Сцена ─────────────

  get sceneId(): string | null {
    return this.scene?.id ?? null;
  }

  /** Открыть сцену: все персонажи встают в стартовые позиции. */
  setScene(scene: Scene): void {
    this.stopAll();
    this.scene = scene;
    this.sprites.clear();
    for (const c of scene.characters) this.sprites.set(c.id, this.initialState(c));
    this.version++;
  }

  /**
   * Сцена изменилась в редакторе (добавили/удалили персонажа, сменили картинку).
   * Состояние существующих персонажей сохраняется.
   */
  syncScene(scene: Scene): void {
    if (!this.scene || this.scene.id !== scene.id) {
      this.setScene(scene);
      return;
    }
    this.scene = scene;
    const ids = new Set(scene.characters.map((c) => c.id));
    for (const id of [...this.sprites.keys()]) {
      if (!ids.has(id)) {
        this.sprites.delete(id);
        this.killThreads((t) => t.charId === id);
      }
    }
    for (const c of scene.characters) {
      const s = this.sprites.get(c.id);
      if (!s) this.sprites.set(c.id, this.initialState(c));
      else {
        const { w, h } = this.sizeOf(c);
        s.w = w;
        s.h = h;
      }
    }
    this.version++;
  }

  /** Вернуть одного персонажа в старт (после перетаскивания на сцене). */
  resetSprite(c: Character): void {
    this.sprites.set(c.id, this.initialState(c));
    this.version++;
  }

  /** Кнопка «Сброс». */
  resetAll(): void {
    if (!this.scene) return;
    this.stopAll();
    for (const c of this.scene.characters) this.sprites.set(c.id, this.initialState(c));
    this.version++;
  }

  private sizeOf(c: Character) {
    return this.opts.sizeOf?.(c) ?? { w: 3, h: 3 };
  }

  private initialState(c: Character): SpriteState {
    const { w, h } = this.sizeOf(c);
    return {
      id: c.id,
      x: c.start.x,
      y: c.start.y,
      hop: 0,
      angle: c.start.angle,
      scale: c.start.scale,
      visible: c.start.visible,
      opacity: c.start.visible ? 1 : 0,
      say: null,
      frame: 0,
      taps: 0,
      w,
      h,
    };
  }

  private character(id: string): Character | undefined {
    return this.scene?.characters.find((c) => c.id === id);
  }

  // ───────────── Запуск ─────────────

  /** Зелёный флаг: перезапуск сцены с начала. */
  greenFlag(): void {
    if (!this.scene) return;
    this.resetAll();
    this.touching.clear();
    this.trigger((b) => b.type === 'START_FLAG');
  }

  /** Касание персонажа на сцене. */
  tap(charId: string): void {
    const s = this.sprites.get(charId);
    if (!s || !s.visible) return;
    s.taps++;
    this.trigger((b) => b.type === 'START_TAP', charId);
  }

  /** Клик по скрипту в рабочей области — запускает только его. */
  runScript(charId: string, scriptId: string): void {
    const ch = this.character(charId);
    const sc = ch?.scripts.find((s) => s.id === scriptId);
    if (ch && sc) this.startThread(ch, sc);
  }

  sendMessage(color: number): void {
    this.trigger((b) => b.type === 'START_MESSAGE' && Number(b.value ?? 0) === color, undefined, true);
  }

  private trigger(match: (first: Block) => boolean, onlyChar?: string, deferred = false): void {
    if (!this.scene) return;
    for (const ch of this.scene.characters) {
      if (onlyChar && ch.id !== onlyChar) continue;
      for (const sc of ch.scripts) {
        const first = sc.blocks[0];
        if (first && match(first)) {
          if (deferred) this.pendingStarts.push({ ch, script: sc });
          else this.startThread(ch, sc);
        }
      }
    }
  }

  /** Правило 7: если скрипт уже работает, он начинается заново. */
  private startThread(ch: Character, script: Script): void {
    const key = `${ch.id}:${script.id}`;
    this.killThreads((t) => t.key === key);
    const t: Thread = {
      key,
      charId: ch.id,
      scriptId: script.id,
      gen: null as unknown as Gen,
      current: null,
      speed: 1,
      frames: 0,
      done: false,
    };
    t.gen = this.runScript_(t, ch, script);
    this.threads.push(t);
  }

  private killThreads(pred: (t: Thread) => boolean): void {
    for (const t of this.threads) {
      if (!t.done && pred(t)) {
        t.done = true;
        t.gen.return();
        const s = this.sprites.get(t.charId);
        if (s) s.hop = 0;
      }
    }
  }

  stopAll(): void {
    this.killThreads(() => true);
    this.threads = [];
    this.pendingStarts = [];
    this.pendingScene = null;
    for (const s of this.sprites.values()) {
      s.say = null;
      s.hop = 0;
      // Незавершённое скрытие/появление доводится до конца
      s.opacity = s.visible ? 1 : 0;
    }
    this.opts.audio?.stopAll();
    this.version++;
  }

  isRunning(): boolean {
    return this.threads.some((t) => !t.done);
  }

  /** id блоков, которые сейчас выполняются (для подсветки). */
  activeBlocks(): Set<string> {
    const r = new Set<string>();
    for (const t of this.threads) if (!t.done && t.current) r.add(t.current);
    return r;
  }

  runningScripts(): Set<string> {
    const r = new Set<string>();
    for (const t of this.threads) if (!t.done) r.add(t.scriptId);
    return r;
  }

  // ───────────── Кадр ─────────────

  /** Продвинуть время на dt секунд. */
  step(dt: number): void {
    this.dt = Math.max(0, Math.min(dt, 0.1));
    this.time += this.dt;

    if (this.pendingStarts.length) {
      const starts = this.pendingStarts;
      this.pendingStarts = [];
      for (const { ch, script } of starts) this.startThread(ch, script);
    }

    // Новые потоки, созданные во время шага, начинают со следующего кадра
    const list = this.threads.slice();
    for (const t of list) {
      if (t.done) continue;
      const r = t.gen.next();
      if (r.done) {
        t.done = true;
        t.current = null;
      }
      if (this.pendingScene !== null) break;
    }
    this.threads = this.threads.filter((t) => !t.done);

    if (this.pendingScene !== null) {
      const n = this.pendingScene;
      this.pendingScene = null;
      const scene = this.opts.getProject().scenes[n - 1];
      if (scene) {
        this.setScene(scene);
        this.touching.clear();
        this.opts.onSceneChange?.(scene.id);
        this.trigger((b) => b.type === 'START_FLAG');
      } else {
        this.stopAll();
      }
    } else {
      this.checkCollisions();
    }
    this.version++;
  }

  // ───────────── Столкновения ─────────────

  private rect(s: SpriteState) {
    const k = (s.scale / 100) * (1 - COLLISION_SHRINK);
    const w = s.w * k;
    const h = s.h * k;
    const cx = s.x + 0.5;
    const cy = s.y + 0.5 - s.hop;
    return { l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 };
  }

  private checkCollisions(): void {
    if (!this.scene) return;
    const list = [...this.sprites.values()].filter((s) => s.visible);
    const now = new Set<string>();
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = this.rect(list[i]);
        const b = this.rect(list[j]);
        if (a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b) {
          const key = list[i].id < list[j].id ? `${list[i].id}|${list[j].id}` : `${list[j].id}|${list[i].id}`;
          now.add(key);
          if (!this.touching.has(key)) {
            // Событие один раз в момент касания
            this.trigger((bl) => bl.type === 'START_BUMP', list[i].id, true);
            this.trigger((bl) => bl.type === 'START_BUMP', list[j].id, true);
          }
        }
      }
    }
    this.touching = now;
  }

  // ───────────── Исполнение блоков ─────────────

  private *frame(t: Thread): Gen {
    t.frames++;
    yield;
  }

  /** Анимация длительностью dur секунд; onProgress получает 0..1. */
  private *timed(t: Thread, dur: number, onProgress: (p: number) => void): Gen {
    if (dur <= 0) {
      onProgress(1);
      return;
    }
    let el = 0;
    while (el < dur) {
      yield* this.frame(t);
      el += this.dt;
      onProgress(Math.min(1, el / dur));
    }
  }

  private *runScript_(t: Thread, ch: Character, script: Script): Gen {
    const blocks = script.blocks;
    const body = blocks.length && isTrigger(blocks[0].type) ? blocks.slice(1) : blocks;
    if (blocks.length && isTrigger(blocks[0].type)) t.current = blocks[0].id;
    for (;;) {
      const f0 = t.frames;
      t.speed = 1;
      const restart = yield* this.runBlocks(t, ch, body);
      if (!restart) break;
      // Правило 9: каждая итерация занимает хотя бы один кадр
      if (t.frames === f0) yield* this.frame(t);
    }
    t.current = null;
  }

  /** Возвращает true, если скрипт надо начать заново (блок «Повторять всегда»). */
  private *runBlocks(t: Thread, ch: Character, blocks: Block[]): Generator<void, boolean, void> {
    for (const b of blocks) {
      t.current = b.id;
      const r = yield* this.exec(t, ch, b);
      if (r === 'forever') return true;
      if (r === 'end') return false;
    }
    return false;
  }

  private *exec(t: Thread, ch: Character, b: Block): Generator<void, 'forever' | 'end' | void, void> {
    const s = this.sprites.get(ch.id);
    if (!s) return 'end';
    const n = typeof b.value === 'number' ? b.value : Number(b.value ?? 1) || 1;
    const k = SPEED_FACTORS[t.speed] ?? 1;

    switch (b.type) {
      case 'START_FLAG':
      case 'START_TAP':
      case 'START_BUMP':
      case 'START_MESSAGE':
        return; // в середине скрипта события ничего не делают

      case 'SEND_MESSAGE':
        this.sendMessage(Number(b.value ?? 0));
        return;

      case 'MOVE_RIGHT':
      case 'MOVE_LEFT':
      case 'MOVE_UP':
      case 'MOVE_DOWN': {
        const dx = b.type === 'MOVE_RIGHT' ? n : b.type === 'MOVE_LEFT' ? -n : 0;
        const dy = b.type === 'MOVE_DOWN' ? n : b.type === 'MOVE_UP' ? -n : 0;
        // Приращения, а не абсолютные значения: несколько скриптов могут двигать персонажа одновременно
        let last = 0;
        yield* this.timed(t, n * STEP_TIME * k, (p) => {
          const d = p - last;
          last = p;
          // Правило 5: вышел за край — появляется с другой стороны
          if (dx) s.x = mod(s.x + dx * d, GRID_W);
          if (dy) s.y = mod(s.y + dy * d, GRID_H);
        });
        // Убираем накопленную погрешность
        s.x = mod(Math.round(s.x * 1000) / 1000, GRID_W);
        s.y = mod(Math.round(s.y * 1000) / 1000, GRID_H);
        return;
      }

      case 'RANDOM_MOVE': {
        const dir = Math.floor((this.opts.random ?? Math.random)() * 4) % 4;
        const t2 = (['MOVE_RIGHT', 'MOVE_LEFT', 'MOVE_UP', 'MOVE_DOWN'] as const)[dir];
        return yield* this.exec(t, ch, { ...b, type: t2 });
      }

      case 'GO_TO': {
        // Едет прямо в выбранную клетку, без переноса через край
        const v = Math.round(Number(b.value ?? 0));
        const tx = v % GRID_W;
        const ty = Math.floor(v / GRID_W);
        const dx = tx - s.x;
        const dy = ty - s.y;
        const dist = Math.hypot(dx, dy);
        let last = 0;
        yield* this.timed(t, dist * STEP_TIME * k, (p) => {
          s.x += dx * (p - last);
          s.y += dy * (p - last);
          last = p;
        });
        s.x = tx;
        s.y = ty;
        return;
      }

      case 'TURN_CW':
      case 'TURN_CCW': {
        const sign = b.type === 'TURN_CW' ? 1 : -1;
        let last = 0;
        yield* this.timed(t, n * STEP_TIME * k, (p) => {
          s.angle += sign * 30 * n * (p - last);
          last = p;
        });
        s.angle = mod(Math.round(s.angle * 1000) / 1000, 360);
        return;
      }

      case 'HOP': {
        // Подъём и спуск: по полклетки времени на клетку высоты в каждую сторону, минимум 0,5 с
        const dur = Math.max(2 * STEP_TIME, n * STEP_TIME) * k;
        yield* this.timed(t, dur, (p) => {
          s.hop = n * 4 * p * (1 - p);
        });
        s.hop = 0;
        return;
      }

      case 'GO_HOME':
        s.x = ch.start.x;
        s.y = ch.start.y;
        s.angle = ch.start.angle;
        return;

      case 'SAY': {
        const text = String(b.value ?? '');
        s.say = text;
        let el = 0;
        while (el < SAY_TIME) {
          yield* this.frame(t);
          el += this.dt;
        }
        if (s.say === text) s.say = null;
        return;
      }

      case 'GROW':
      case 'SHRINK': {
        const sign = b.type === 'GROW' ? 1 : -1;
        const from = s.scale;
        const to = Math.min(MAX_SCALE, Math.max(MIN_SCALE, from + sign * 10 * n));
        yield* this.timed(t, n * SIZE_STEP_TIME * k, (p) => {
          s.scale = from + (to - from) * p;
        });
        s.scale = to;
        return;
      }

      case 'RESET_SIZE':
        s.scale = 100;
        return;

      case 'NEXT_FRAME': {
        const count = 1 + (ch.frames?.length ?? 0);
        s.frame = (s.frame + 1) % count;
        // Смена кадра — короткое действие, чтобы цикл «кадр + шаг» выглядел как ходьба
        let el = 0;
        while (el < 0.1 * k - 1e-9) {
          yield* this.frame(t);
          el += this.dt;
        }
        return;
      }

      case 'HIDE':
      case 'SHOW': {
        const target = b.type === 'SHOW' ? 1 : 0;
        if (target === 1) s.visible = true;
        const o0 = s.opacity;
        yield* this.timed(t, FADE_TIME, (p) => {
          s.opacity = o0 + (target - o0) * p;
        });
        s.opacity = target;
        s.visible = target === 1;
        return;
      }

      case 'PLAY_SOUND': {
        const h = this.opts.audio?.playLibrary(String(b.value ?? ''));
        if (!h) return;
        try {
          while (!h.isDone()) yield* this.frame(t);
        } finally {
          if (!h.isDone()) h.stop();
        }
        return;
      }

      case 'PLAY_RECORDING': {
        const rec = ch.sounds.find((r) => r.id === b.value) ?? (b.value ? undefined : ch.sounds[0]);
        if (!rec) return;
        const h = this.opts.audio?.playRecording(ch.id, rec.id, rec.data);
        if (!h) return;
        try {
          while (!h.isDone()) yield* this.frame(t);
        } finally {
          if (!h.isDone()) h.stop();
        }
        return;
      }

      case 'WAIT': {
        const dur = n / 10;
        let el = 0;
        while (el < dur - 1e-9) {
          yield* this.frame(t);
          el += this.dt;
        }
        return;
      }

      case 'WAIT_TAP': {
        const n0 = s.taps;
        while (s.taps === n0) yield* this.frame(t);
        return;
      }

      case 'SPEED':
        t.speed = Math.min(2, Math.max(0, Number(b.value ?? 1)));
        return;

      case 'REPEAT': {
        const children = b.children ?? [];
        for (let i = 0; i < n; i++) {
          const f0 = t.frames;
          const r = yield* this.runBlocks(t, ch, children);
          if (r) return 'forever';
          // Правило 9: пустой цикл не вешает страницу
          if (t.frames === f0) yield* this.frame(t);
          t.current = b.id;
        }
        return;
      }

      case 'STOP':
        this.killThreads((o) => o.charId === ch.id && o !== t);
        return;

      case 'END':
        return 'end';

      case 'FOREVER':
        return 'forever';

      case 'GO_SCENE':
        this.pendingScene = Math.round(n);
        yield* this.frame(t);
        return 'end';
    }
  }
}

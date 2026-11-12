import { describe, expect, it, vi } from 'vitest';
import { Interpreter, type AudioPort, type SoundHandle } from '../src/interpreter';
import { createBlock, createCharacter, createProject, createScene } from '../src/model/factory';
import type { Block, BlockType, Character, Project } from '../src/model/types';
import { uid } from '../src/model/ids';

const FPS = 60;
const DT = 1 / FPS;

function b(type: BlockType, value?: number | string, children?: Block[]): Block {
  const bl = createBlock(type, value);
  if (children) bl.children = children;
  return bl;
}

function char(x = 5, y = 5, name = 'A'): Character {
  return createCharacter(name, { type: 'library', id: 'cat' }, x, y);
}

function script(c: Character, blocks: Block[]) {
  const s = { id: uid('sc'), x: 0, y: 0, blocks };
  c.scripts.push(s);
  return s;
}

function setup(chars: Character[], audio?: AudioPort, extraScenes = 0) {
  const p: Project = createProject('t');
  p.scenes[0].characters.push(...chars);
  for (let i = 0; i < extraScenes; i++) p.scenes.push(createScene());
  const onSceneChange = vi.fn();
  const it = new Interpreter({ getProject: () => p, audio, onSceneChange, sizeOf: () => ({ w: 2, h: 2 }) });
  it.setScene(p.scenes[0]);
  return { p, it, onSceneChange };
}

function run(it: Interpreter, seconds: number) {
  const n = Math.round(seconds * FPS);
  for (let i = 0; i < n; i++) it.step(DT);
}

const sp = (it: Interpreter, c: Character) => it.sprites.get(c.id)!;

describe('Движение', () => {
  it('вправо, влево, вверх, вниз сдвигают на N клеток', () => {
    const c = char(5, 5);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 3), b('MOVE_DOWN', 2), b('MOVE_LEFT', 1), b('MOVE_UP', 4)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 3);
    expect(sp(it, c).x).toBeCloseTo(7);
    expect(sp(it, c).y).toBeCloseTo(3);
    expect(it.isRunning()).toBe(false);
  });

  it('одна клетка занимает 0,25 с на обычной скорости, движение плавное', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 4)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.5);
    // Через половину времени персонаж на середине пути, не скачком
    expect(sp(it, c).x).toBeGreaterThan(1.7);
    expect(sp(it, c).x).toBeLessThan(2.3);
    run(it, 0.55);
    expect(sp(it, c).x).toBeCloseTo(4);
  });

  it('поворот по и против часовой стрелки шагами по 30°', () => {
    const c = char();
    script(c, [b('START_FLAG'), b('TURN_CW', 3)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.5);
    expect(sp(it, c).angle).toBeGreaterThan(30);
    expect(sp(it, c).angle).toBeLessThan(90);
    run(it, 0.5);
    expect(sp(it, c).angle).toBeCloseTo(90);

    const d = char();
    script(d, [b('START_FLAG'), b('TURN_CCW', 2)]);
    const s2 = setup([d]);
    s2.it.greenFlag();
    run(s2.it, 1);
    expect(sp(s2.it, d).angle).toBeCloseTo(300);
  });

  it('прыжок поднимает и возвращает на место', () => {
    const c = char(5, 8);
    script(c, [b('START_FLAG'), b('HOP', 4)]);
    const { it } = setup([c]);
    it.greenFlag();
    let maxHop = 0;
    for (let i = 0; i < 90; i++) {
      it.step(DT);
      maxHop = Math.max(maxHop, sp(it, c).hop);
    }
    expect(maxHop).toBeGreaterThan(3.9);
    expect(sp(it, c).hop).toBe(0);
    expect(sp(it, c).y).toBe(8);
  });

  it('домой: стартовая позиция и угол', () => {
    const c = char(2, 3);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 5), b('TURN_CW', 2), b('GO_HOME')]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 3);
    expect(sp(it, c)).toMatchObject({ x: 2, y: 3, angle: 0 });
  });

  it('правило 5: за краем сцены персонаж появляется с другой стороны', () => {
    const c = char(18, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 4), b('MOVE_UP', 2)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 2);
    expect(sp(it, c).x).toBeCloseTo(2);
    expect(sp(it, c).y).toBeCloseTo(13);
  });
});

describe('Вид', () => {
  it('сказать показывает пузырь на 2 секунды', () => {
    const c = char();
    script(c, [b('START_FLAG'), b('SAY', 'Салам!')]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 1);
    expect(sp(it, c).say).toBe('Салам!');
    run(it, 1.1);
    expect(sp(it, c).say).toBeNull();
  });

  it('увеличить, уменьшить по 10 % за шаг, пределы 25–400 %, сбросить размер', () => {
    const c = char();
    script(c, [b('START_FLAG'), b('GROW', 3)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 1);
    expect(sp(it, c).scale).toBe(130);

    const d = char();
    script(d, [b('START_FLAG'), b('REPEAT', 99, [b('SHRINK', 10)])]);
    const s2 = setup([d]);
    s2.it.greenFlag();
    run(s2.it, 10);
    expect(sp(s2.it, d).scale).toBe(25);

    const e = char();
    script(e, [b('START_FLAG'), b('REPEAT', 5, [b('GROW', 10)]), b('RESET_SIZE')]);
    const s3 = setup([e]);
    s3.it.greenFlag();
    for (let i = 0; i < 2000 && s3.it.isRunning(); i++) {
      s3.it.step(DT);
      expect(sp(s3.it, e).scale).toBeLessThanOrEqual(400);
    }
    expect(sp(s3.it, e).scale).toBe(100);
  });

  it('скрыть и показать плавно за 0,3 с', () => {
    const c = char();
    script(c, [b('START_FLAG'), b('HIDE'), b('WAIT', 5), b('SHOW')]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.15);
    expect(sp(it, c).opacity).toBeGreaterThan(0.2);
    expect(sp(it, c).opacity).toBeLessThan(0.8);
    run(it, 0.2);
    expect(sp(it, c).visible).toBe(false);
    expect(sp(it, c).opacity).toBe(0);
    run(it, 1);
    expect(sp(it, c).visible).toBe(true);
    expect(sp(it, c).opacity).toBe(1);
  });
});

function fakeAudio(duration = 0.5) {
  const played: string[] = [];
  let stopped = 0;
  const handles: Array<{ t: number }> = [];
  const make = (): SoundHandle => {
    const h = { t: 0 };
    handles.push(h);
    return { isDone: () => h.t >= duration, stop: () => { h.t = duration; } };
  };
  const port: AudioPort = {
    playLibrary: (id) => { played.push(id); return make(); },
    playRecording: (_c, id) => { played.push('rec:' + id); return make(); },
    stopAll: () => { stopped++; },
  };
  return { port, played, tick: (dt: number) => handles.forEach((h) => (h.t += dt)), stopped: () => stopped };
}

describe('Звук', () => {
  it('звук из библиотеки проигрывается до конца, потом скрипт идёт дальше', () => {
    const a = fakeAudio(0.5);
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('PLAY_SOUND', 'bell'), b('MOVE_RIGHT', 1)]);
    const { it } = setup([c], a.port);
    it.greenFlag();
    for (let i = 0; i < 20; i++) { it.step(DT); a.tick(DT); }
    expect(a.played).toEqual(['bell']);
    expect(sp(it, c).x).toBe(0);
    for (let i = 0; i < 40; i++) { it.step(DT); a.tick(DT); }
    expect(sp(it, c).x).toBeCloseTo(1);
  });

  it('своя запись проигрывается', () => {
    const a = fakeAudio(0.2);
    const c = char();
    c.sounds.push({ id: 'r1', name: '1', data: 'data:audio/webm;base64,AAAA', duration: 1 });
    script(c, [b('START_FLAG'), b('PLAY_RECORDING', 'r1')]);
    const { it } = setup([c], a.port);
    it.greenFlag();
    for (let i = 0; i < 30; i++) { it.step(DT); a.tick(DT); }
    expect(a.played).toEqual(['rec:r1']);
    expect(it.isRunning()).toBe(false);
  });

  it('стоп останавливает звуки', () => {
    const a = fakeAudio(5);
    const c = char();
    script(c, [b('START_FLAG'), b('PLAY_SOUND', 'bell')]);
    const { it } = setup([c], a.port);
    it.greenFlag();
    it.step(DT);
    it.stopAll();
    expect(a.stopped()).toBeGreaterThan(0);
    expect(it.isRunning()).toBe(false);
  });
});

describe('Управление', () => {
  it('ждать N десятых секунды', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('WAIT', 10), b('MOVE_RIGHT', 1)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.9);
    expect(sp(it, c).x).toBe(0);
    run(it, 0.5);
    expect(sp(it, c).x).toBeCloseTo(1);
  });

  it('скорость: медленно вдвое дольше, быстро вдвое короче', () => {
    const slow = char(0, 0);
    script(slow, [b('START_FLAG'), b('SPEED', 0), b('MOVE_RIGHT', 2)]);
    const fast = char(0, 5);
    script(fast, [b('START_FLAG'), b('SPEED', 2), b('MOVE_RIGHT', 2)]);
    const normal = char(0, 10);
    script(normal, [b('START_FLAG'), b('MOVE_RIGHT', 2)]);
    const { it } = setup([slow, fast, normal]);
    it.greenFlag();
    run(it, 0.27);
    expect(sp(it, fast).x).toBeCloseTo(2);
    expect(sp(it, normal).x).toBeCloseTo(1, 0);
    expect(sp(it, slow).x).toBeCloseTo(0.5, 0);
    run(it, 0.8);
    expect(sp(it, slow).x).toBeCloseTo(2);
  });

  it('повторить выполняет вложенные блоки N раз', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('REPEAT', 3, [b('MOVE_RIGHT', 2)])]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 2);
    expect(sp(it, c).x).toBeCloseTo(6);
  });

  it('правило 10: вложенные «Повторить» до 3 уровней', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('REPEAT', 2, [b('REPEAT', 2, [b('REPEAT', 2, [b('MOVE_RIGHT', 1)])])])]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 3);
    expect(sp(it, c).x).toBeCloseTo(8);
  });

  it('остановить прерывает остальные скрипты этого персонажа, но не других', () => {
    const c = char(0, 0);
    const d = char(0, 5);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 10)]);
    script(c, [b('START_FLAG'), b('WAIT', 5), b('STOP'), b('MOVE_DOWN', 1)]);
    script(d, [b('START_FLAG'), b('MOVE_RIGHT', 10)]);
    const { it } = setup([c, d]);
    it.greenFlag();
    run(it, 3);
    expect(sp(it, c).x).toBeLessThan(3);
    expect(sp(it, c).y).toBeCloseTo(1);
    expect(sp(it, d).x).toBeCloseTo(10);
  });
});

describe('Конец', () => {
  it('конец завершает скрипт без действий', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 1), b('END')]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.5);
    expect(it.isRunning()).toBe(false);
    expect(sp(it, c).x).toBeCloseTo(1);
  });

  it('повторять всегда начинает скрипт заново', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 1), b('FOREVER')]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 1.05);
    expect(sp(it, c).x).toBeCloseTo(4, 0);
    expect(it.isRunning()).toBe(true);
  });

  it('правило 9: цикл без длительности не вешает страницу', () => {
    const c = char();
    script(c, [b('START_FLAG'), b('RESET_SIZE'), b('FOREVER')]);
    const d = char();
    script(d, [b('START_FLAG'), b('REPEAT', 99, [b('RESET_SIZE')]), b('FOREVER')]);
    const { it } = setup([c, d]);
    it.greenFlag();
    const t0 = Date.now();
    run(it, 2);
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(it.isRunning()).toBe(true);
  });

  it('перейти к сцене открывает выбранную и запускает в ней скрипты «по флагу»', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 1), b('GO_SCENE', 2)]);
    const { p, it, onSceneChange } = setup([c], undefined, 1);
    const d = char(3, 3, 'B');
    script(d, [b('START_FLAG'), b('MOVE_DOWN', 2)]);
    p.scenes[1].characters.push(d);
    it.greenFlag();
    run(it, 0.4);
    expect(onSceneChange).toHaveBeenCalledWith(p.scenes[1].id);
    expect(it.sceneId).toBe(p.scenes[1].id);
    expect(it.sprites.has(c.id)).toBe(false);
    run(it, 1);
    expect(sp(it, d).y).toBeCloseTo(5);
  });
});

describe('События', () => {
  it('старт по флагу запускает только флаговые скрипты', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 1)]);
    script(c, [b('START_TAP'), b('MOVE_DOWN', 1)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 1);
    expect(sp(it, c)).toMatchObject({ x: 1, y: 0 });
  });

  it('старт по касанию', () => {
    const c = char(0, 0);
    script(c, [b('START_TAP'), b('MOVE_DOWN', 2)]);
    const { it } = setup([c]);
    it.tap(c.id);
    run(it, 1);
    expect(sp(it, c).y).toBeCloseTo(2);
  });

  it('сообщение запускает скрипты того же цвета у всех персонажей и идёт дальше', () => {
    const a = char(0, 0);
    const r = char(0, 5);
    const g = char(0, 10);
    script(a, [b('START_FLAG'), b('SEND_MESSAGE', 2), b('MOVE_RIGHT', 1)]);
    script(r, [b('START_MESSAGE', 2), b('MOVE_RIGHT', 3)]);
    script(g, [b('START_MESSAGE', 4), b('MOVE_RIGHT', 3)]);
    const { it } = setup([a, r, g]);
    it.greenFlag();
    run(it, 0.3);
    expect(sp(it, a).x).toBeCloseTo(1, 0); // отправитель не ждёт
    run(it, 1);
    expect(sp(it, r).x).toBeCloseTo(3);
    expect(sp(it, g).x).toBe(0);
  });

  it('столкновение срабатывает один раз в момент касания и снова — только после расхождения', () => {
    const a = char(0, 5);
    const ball = char(9, 5, 'ball');
    let bumps = 0;
    script(a, [b('START_FLAG'), b('MOVE_RIGHT', 8), b('WAIT', 5), b('MOVE_LEFT', 8), b('WAIT', 5), b('MOVE_RIGHT', 8)]);
    script(ball, [b('START_BUMP'), b('SAY', 'ой')]);
    const { it } = setup([a, ball]);
    it.greenFlag();
    let wasSaying = false;
    for (let i = 0; i < 60 * 8; i++) {
      it.step(DT);
      const saying = sp(it, ball).say !== null;
      if (saying && !wasSaying) bumps++;
      wasSaying = saying;
    }
    expect(bumps).toBe(2);
  });

  it('скрытые персонажи не сталкиваются', () => {
    const a = char(0, 5);
    const ball = char(4, 5);
    ball.start.visible = false;
    script(a, [b('START_FLAG'), b('MOVE_RIGHT', 6)]);
    script(ball, [b('START_BUMP'), b('SHOW')]);
    const { it } = setup([a, ball]);
    it.greenFlag();
    run(it, 2);
    expect(sp(it, ball).visible).toBe(false);
  });

  it('столкновение учитывает прыжок: перепрыгнул — не столкнулся', () => {
    const hero = char(5, 10, 'hero');
    const ball = char(15, 10, 'ball');
    script(ball, [b('START_FLAG'), b('MOVE_LEFT', 1), b('FOREVER')]);
    script(hero, [b('START_TAP'), b('HOP', 5)]);
    script(hero, [b('START_BUMP'), b('SAY', 'ай')]);
    const { it } = setup([hero, ball]);
    it.greenFlag();
    // Мяч катится; прыгаем, когда он близко
    for (let i = 0; i < 60 * 6; i++) {
      const dx = sp(it, ball).x - sp(it, hero).x;
      if (dx > 2.1 && dx < 2.3 && sp(it, hero).hop === 0) it.tap(hero.id);
      it.step(DT);
      expect(sp(it, hero).say).toBeNull();
    }
  });
});

describe('Правила исполнения', () => {
  it('правило 4: несколько скриптов одного персонажа выполняются одновременно', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 4)]);
    script(c, [b('START_FLAG'), b('MOVE_DOWN', 4)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 1.1);
    expect(sp(it, c)).toMatchObject({ x: 4, y: 4 });
  });

  it('правило 7: событие во время работы скрипта начинает его заново', () => {
    const c = char(0, 0);
    script(c, [b('START_TAP'), b('SAY', 'привет'), b('MOVE_RIGHT', 1)]);
    const { it } = setup([c]);
    it.tap(c.id);
    run(it, 1.5);
    it.tap(c.id);
    run(it, 1.5);
    expect(sp(it, c).x).toBe(0); // перезапуск: ещё говорит
    run(it, 1);
    expect(sp(it, c).x).toBeCloseTo(1);
  });

  it('правило 8: повторный флаг перезапускает сцену с начала', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 10)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 1);
    expect(sp(it, c).x).toBeGreaterThan(3);
    it.greenFlag();
    expect(sp(it, c).x).toBe(0);
    run(it, 0.5);
    expect(sp(it, c).x).toBeLessThan(2.1);
  });

  it('клик по скрипту запускает только его', () => {
    const c = char(0, 0);
    const s1 = script(c, [b('MOVE_RIGHT', 2)]);
    script(c, [b('MOVE_DOWN', 2)]);
    const { it } = setup([c]);
    it.runScript(c.id, s1.id);
    run(it, 1);
    expect(sp(it, c)).toMatchObject({ x: 2, y: 0 });
  });

  it('текущий блок отмечается для подсветки', () => {
    const c = char(0, 0);
    const mv = b('MOVE_RIGHT', 4);
    script(c, [b('START_FLAG'), mv]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.2);
    expect(it.activeBlocks().has(mv.id)).toBe(true);
  });

  it('сброс возвращает стартовые позицию, размер и видимость', () => {
    const c = char(1, 1);
    script(c, [b('START_FLAG'), b('MOVE_RIGHT', 2), b('GROW', 2), b('HIDE')]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 2);
    it.resetAll();
    expect(sp(it, c)).toMatchObject({ x: 1, y: 1, scale: 100, visible: true, angle: 0 });
  });

  it('12 персонажей × 12 скриптов: кадр считается быстро', () => {
    const chars = Array.from({ length: 12 }, (_, i) => {
      const c = char(i, i);
      script(c, [b('START_FLAG'), b('MOVE_RIGHT', 1), b('TURN_CW', 1), b('HOP', 1), b('FOREVER')]);
      return c;
    });
    const { it } = setup(chars);
    it.greenFlag();
    const t0 = performance.now();
    run(it, 5);
    const perFrame = (performance.now() - t0) / (5 * FPS);
    expect(perFrame).toBeLessThan(2);
  });
});

describe('Кадры анимации', () => {
  it('«Следующий кадр» перебирает кадры по кругу, сброс возвращает первый', () => {
    const c = char();
    c.frames = [{ type: 'library', id: 'cat--2' }, { type: 'library', id: 'cat--3' }];
    script(c, [b('START_FLAG'), b('NEXT_FRAME'), b('NEXT_FRAME')]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.05);
    expect(sp(it, c).frame).toBe(1);
    run(it, 0.5);
    expect(sp(it, c).frame).toBe(2);
    it.greenFlag();
    expect(sp(it, c).frame).toBe(0);
  });

  it('без дополнительных кадров ничего не ломается', () => {
    const c = char();
    script(c, [b('START_FLAG'), b('REPEAT', 3, [b('NEXT_FRAME')])]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 1);
    expect(sp(it, c).frame).toBe(0);
    expect(it.isRunning()).toBe(false);
  });
});

describe('Новые блоки', () => {
  it('«Ждать касания» ждёт нажатия на персонажа', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('WAIT_TAP'), b('MOVE_RIGHT', 2)]);
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 2);
    expect(sp(it, c).x).toBe(0);
    expect(it.isRunning()).toBe(true);
    it.tap(c.id);
    run(it, 1);
    expect(sp(it, c).x).toBeCloseTo(2);
  });

  it('«Случайный шаг» идёт в одну из четырёх сторон', () => {
    const results = new Set<string>();
    for (const r of [0.1, 0.3, 0.6, 0.9]) {
      const c = char(5, 5);
      script(c, [b('START_FLAG'), b('RANDOM_MOVE', 2)]);
      const p = createProject('t');
      p.scenes[0].characters.push(c);
      const it = new Interpreter({ getProject: () => p, random: () => r });
      it.setScene(p.scenes[0]);
      it.greenFlag();
      run(it, 1);
      const s = it.sprites.get(c.id)!;
      results.add(`${Math.round(s.x)},${Math.round(s.y)}`);
    }
    expect([...results].sort()).toEqual(['3,5', '5,3', '5,7', '7,5']);
  });

  it('«Перейти в клетку» плавно приходит в выбранную клетку', () => {
    const c = char(0, 0);
    script(c, [b('START_FLAG'), b('GO_TO', 4 * 20 + 3)]); // x=3, y=4: 5 клеток пути
    const { it } = setup([c]);
    it.greenFlag();
    run(it, 0.6);
    expect(sp(it, c).x).toBeGreaterThan(1);
    expect(sp(it, c).x).toBeLessThan(2.2);
    run(it, 1);
    expect(sp(it, c)).toMatchObject({ x: 3, y: 4 });
  });
});

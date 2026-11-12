// Готовые проекты-заготовки. Ребёнок открывает работающий пример и меняет его под себя.
import type { BlockType, Block, Character, Project, Scene, StageText } from '../model/types';
import { createBlock, createCharacter, createProject, createScene } from '../model/factory';
import { uid } from '../model/ids';
import { translate } from '../i18n';
import { getLibItem, libName, libraryFrames } from '../library';

/** Короткая запись блока: [тип, значение?, вложенные?] */
type B = [BlockType, (number | string)?, B[]?];

function blocks(spec: B[]): Block[] {
  return spec.map(([type, value, children]) => {
    const b = createBlock(type, value);
    if (children) b.children = blocks(children);
    return b;
  });
}

interface Ctx {
  lang: string;
  t: (key: string) => string;
}

function char(ctx: Ctx, libId: string, x: number, y: number, scripts: B[][], scale = 100): Character {
  const c = createCharacter(libName(getLibItem(libId)?.names, ctx.lang) || libId, { type: 'library', id: libId }, x, y);
  c.start.scale = scale;
  const frames = libraryFrames(libId);
  if (frames.length) c.frames = frames;
  c.scripts = scripts.map((s, i) => ({ id: uid('sc'), x: 20, y: 40 + i * 100, blocks: blocks(s) }));
  return c;
}

function scene(bg: string, characters: Character[], texts: Array<Omit<StageText, 'id'>> = []): Scene {
  const s = createScene();
  s.background = { type: 'library', id: bg };
  s.characters = characters;
  s.texts = texts.map((t) => ({ ...t, id: uid('t') }));
  return s;
}

function project(ctx: Ctx, titleKey: string, scenes: Scene[]): Project {
  const p = createProject(ctx.t(titleKey));
  p.scenes = scenes;
  p.activeSceneId = scenes[0].id;
  return p;
}

export interface Template {
  id: string;
  titleKey: string;
  descKey: string;
  build: (ctx: Ctx) => Project;
}

export const TEMPLATES: Template[] = [
  {
    id: 'empty',
    titleKey: 'tpl.empty',
    descKey: 'tpl.empty.d',
    build: (ctx) => project(ctx, 'project.untitled', [scene('jailoo', [char(ctx, 'cat', 4, 9, [])])]),
  },
  {
    id: 'cartoon',
    titleKey: 'tpl.cartoon',
    descKey: 'tpl.cartoon.d',
    build: (ctx) => project(ctx, 'tpl.cartoon', [
      scene('park', [
        char(ctx, 'cat', 5, 10, [
          [['START_FLAG'], ['SAY', ctx.t('tpl.cartoon.say1')], ['MOVE_RIGHT', 6], ['HOP', 3], ['PLAY_SOUND', 'meow'], ['SAY', ctx.t('tpl.cartoon.say2')], ['END']],
        ]),
        char(ctx, 'bird', 0, 2, [
          [['START_FLAG'], ['MOVE_RIGHT', 1], ['FOREVER']],
        ], 70),
      ]),
    ]),
  },
  {
    id: 'ball',
    titleKey: 'tpl.ball',
    descKey: 'tpl.ball.d',
    build: (ctx) => project(ctx, 'tpl.ball', [
      scene('stadium', [
        char(ctx, 'boy', 4, 10, [
          [['START_TAP'], ['PLAY_SOUND', 'jump'], ['HOP', 6]],
          [['START_BUMP'], ['PLAY_SOUND', 'boing'], ['SAY', ctx.t('tpl.ball.ouch')], ['GO_HOME']],
        ]),
        char(ctx, 'ball', 16, 10, [
          [['START_FLAG'], ['MOVE_LEFT', 1], ['TURN_CCW', 1], ['FOREVER']],
        ], 40),
      ], [{ text: ctx.t('tpl.ball.hint'), x: 10, y: 1.5, size: 'small', color: '#000000' }]),
    ]),
  },
  {
    id: 'card',
    titleKey: 'tpl.card',
    descKey: 'tpl.card.d',
    build: (ctx) => project(ctx, 'tpl.card', [
      scene('garden', [
        char(ctx, 'heart', 9, 6, [
          [['START_FLAG'], ['GROW', 3], ['SHRINK', 3], ['FOREVER']],
        ]),
        char(ctx, 'flower', 3, 10, [[['START_FLAG'], ['TURN_CW', 1], ['FOREVER']]], 80),
        char(ctx, 'flower', 15, 10, [[['START_FLAG'], ['TURN_CCW', 1], ['FOREVER']]], 80),
      ], [{ text: ctx.t('tpl.card.text'), x: 10, y: 2, size: 'large', color: '#e53935' }]),
    ]),
  },
  {
    id: 'race',
    titleKey: 'tpl.race',
    descKey: 'tpl.race.d',
    build: (ctx) => project(ctx, 'tpl.race', [
      scene('jailoo', [
        char(ctx, 'horse', 0, 8, [
          [['START_TAP'], ['MOVE_RIGHT', 1]],
          [['START_BUMP'], ['PLAY_SOUND', 'win'], ['SAY', ctx.t('tpl.race.win')]],
        ], 80),
        char(ctx, 'horse', 0, 11, [
          [['START_TAP'], ['MOVE_RIGHT', 1]],
          [['START_BUMP'], ['PLAY_SOUND', 'win'], ['SAY', ctx.t('tpl.race.win')]],
        ], 80),
        char(ctx, 'star', 18, 9.5, [[['START_FLAG'], ['TURN_CW', 1], ['FOREVER']]], 60),
      ], [{ text: ctx.t('tpl.race.hint'), x: 10, y: 1.5, size: 'small', color: '#000000' }]),
    ]),
  },
  {
    id: 'dance',
    titleKey: 'tpl.dance',
    descKey: 'tpl.dance.d',
    build: (ctx) => project(ctx, 'tpl.dance', [
      scene('jailoo', [
        char(ctx, 'komuz', 9, 10, [[['START_FLAG'], ['PLAY_SOUND', 'komuz'], ['FOREVER']]], 70),
        char(ctx, 'girl_local', 5, 8, [
          [['START_FLAG'], ['REPEAT', 2, [['HOP', 1], ['TURN_CW', 2], ['TURN_CCW', 2]]], ['FOREVER']],
        ]),
        char(ctx, 'boy_local', 13, 8, [
          [['START_FLAG'], ['REPEAT', 2, [['TURN_CCW', 2], ['TURN_CW', 2], ['HOP', 1]]], ['FOREVER']],
        ]),
      ]),
    ]),
  },
  {
    id: 'space',
    titleKey: 'tpl.space',
    descKey: 'tpl.space.d',
    build: (ctx) => project(ctx, 'tpl.space', [
      scene('night', [
        char(ctx, 'rocket', 14, 11, [
          [['START_FLAG'], ['SAY', '3, 2, 1…'], ['PLAY_SOUND', 'laser'], ['SPEED', 2], ['MOVE_UP', 14], ['GO_SCENE', 2]],
        ]),
      ]),
      scene('space', [
        char(ctx, 'astronaut', 2, 6, [
          [['START_FLAG'], ['MOVE_RIGHT', 6], ['SAY', ctx.t('tpl.space.say')], ['TURN_CW', 12], ['END']],
        ]),
        char(ctx, 'alien', 15, 9, [
          [['START_FLAG'], ['WAIT', 30], ['SAY', ctx.t('tpl.space.alien')], ['HOP', 2], ['END']],
        ]),
      ]),
    ]),
  },
  {
    id: 'sea',
    titleKey: 'tpl.sea',
    descKey: 'tpl.sea.d',
    build: (ctx) => project(ctx, 'tpl.sea', [
      scene('underwater', [
        char(ctx, 'fish', 0, 4, [[['START_FLAG'], ['MOVE_RIGHT', 1], ['FOREVER']]], 70),
        char(ctx, 'whale', 14, 9, [
          [['START_FLAG'], ['MOVE_LEFT', 3], ['MOVE_RIGHT', 3], ['FOREVER']],
          [['START_TAP'], ['PLAY_SOUND', 'splash'], ['SAY', ctx.t('tpl.sea.say')]],
        ]),
        char(ctx, 'turtle', 4, 11, [[['START_FLAG'], ['SPEED', 0], ['MOVE_RIGHT', 1], ['FOREVER']]], 60),
      ]),
    ]),
  },
  {
    id: 'talk',
    titleKey: 'tpl.talk',
    descKey: 'tpl.talk.d',
    build: (ctx) => project(ctx, 'tpl.talk', [
      scene('playground', [
        char(ctx, 'girl', 4, 8, [
          [['START_FLAG'], ['SAY', ctx.t('tpl.talk.q')], ['SEND_MESSAGE', 0]],
          [['START_MESSAGE', 1], ['SAY', ctx.t('tpl.talk.a2')], ['HOP', 2]],
        ]),
        char(ctx, 'boy', 14, 8, [
          [['START_MESSAGE', 0], ['SAY', ctx.t('tpl.talk.a1')], ['SEND_MESSAGE', 1]],
        ]),
      ]),
    ]),
  },
];

export function buildTemplate(id: string, lang: string): Project {
  const tpl = TEMPLATES.find((x) => x.id === id) ?? TEMPLATES[0];
  return tpl.build({ lang, t: (k) => translate(lang, k) });
}

import { beforeAll, describe, expect, it } from 'vitest';
import { getBackgrounds, getCharacters, getLibItem, libraryFrames, loadLibrary } from '../src/library';
import { validateProject } from '../src/model/validate';

beforeAll(() => loadLibrary());

describe('Библиотека', () => {
  it('не меньше 60 персонажей и 20 фонов, у всех три названия', () => {
    expect(getCharacters().length).toBeGreaterThanOrEqual(60);
    expect(getBackgrounds().length).toBeGreaterThanOrEqual(20);
    for (const it of [...getCharacters(), ...getBackgrounds()]) {
      expect(it.names.ky && it.names.ru && it.names.en, it.id).toBeTruthy();
    }
  });

  it('местный набор на месте', () => {
    for (const id of ['yurt', 'horse', 'yak', 'eagle', 'komuz', 'kalpak']) expect(getLibItem(id), id).toBeTruthy();
  });

  it('у анимированных персонажей кадры отличаются от основного рисунка', () => {
    const animated = getCharacters().filter((c) => c.frames?.length);
    expect(animated.length).toBeGreaterThanOrEqual(10);
    for (const c of animated) {
      for (const f of c.frames!) expect(f, c.id).not.toBe(c.svg);
      for (const ref of libraryFrames(c.id)) expect(getLibItem(ref.id), ref.id).toBeTruthy();
    }
  });

  it('кадры сохраняются в файл и проходят проверку', () => {
    const p = {
      format: 'kidcode-project', version: 1, title: '', activeSceneId: 's',
      scenes: [{ id: 's', characters: [{ id: 'c', name: 'Кот', image: { type: 'library', id: 'cat' }, frames: libraryFrames('cat') }] }],
    };
    expect(validateProject(p).scenes[0].characters[0].frames).toEqual([{ type: 'library', id: 'cat--2' }]);
  });
});

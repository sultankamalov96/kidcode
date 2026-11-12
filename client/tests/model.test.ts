import { describe, expect, it } from 'vitest';
import { parseProjectFile, ProjectError, validateProject } from '../src/model/validate';

const sample = {
  format: 'kidcode-project',
  version: 1,
  title: 'Мой проект',
  activeSceneId: 's1',
  scenes: [
    {
      id: 's1',
      background: { type: 'library', id: 'park' },
      texts: [{ id: 't1', text: 'Салам!', x: 10, y: 2, size: 'medium', color: '#000000' }],
      characters: [
        {
          id: 'c1',
          name: 'Панда',
          image: { type: 'library', id: 'panda' },
          start: { x: 10, y: 7, angle: 0, scale: 100, visible: true },
          sounds: [],
          scripts: [
            {
              id: 'sc1', x: 120, y: 40,
              blocks: [
                { type: 'START_FLAG' },
                { type: 'MOVE_RIGHT', value: 3 },
                { type: 'REPEAT', value: 2, children: [{ type: 'HOP', value: 2 }] },
                { type: 'END' },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const key = (fn: () => unknown) => {
  try { fn(); } catch (e) { return (e as ProjectError).key; }
  return null;
};

describe('Файл проекта', () => {
  it('пример из ТЗ открывается, блоки получают id', () => {
    const p = validateProject(structuredClone(sample));
    const blocks = p.scenes[0].characters[0].scripts[0].blocks;
    expect(blocks).toHaveLength(4);
    expect(blocks.every((b) => typeof b.id === 'string')).toBe(true);
    expect(blocks[2].children?.[0].value).toBe(2);
  });

  it('повреждённый JSON даёт ошибку, а не исключение браузера', () => {
    expect(key(() => parseProjectFile('{"format": "kidcode-pro'))).toBe('error.fileInvalid');
    expect(key(() => parseProjectFile('[]'))).toBe('error.fileInvalid');
  });

  it('чужой формат и незнакомая версия отклоняются', () => {
    expect(key(() => validateProject({ ...sample, format: 'other' }))).toBe('error.fileNotProject');
    expect(key(() => validateProject({ ...sample, version: 99 }))).toBe('error.fileVersion');
  });

  it('неизвестный блок отклоняется', () => {
    const bad = structuredClone(sample);
    (bad.scenes[0].characters[0].scripts[0].blocks as unknown[]).push({ type: 'EVAL', value: 'alert(1)' });
    expect(key(() => validateProject(bad))).toBe('error.fileInvalid');
  });

  it('значения параметров приводятся к диапазону', () => {
    const p = structuredClone(sample);
    p.scenes[0].characters[0].scripts[0].blocks[1].value = 500;
    expect(validateProject(p).scenes[0].characters[0].scripts[0].blocks[1].value).toBe(20);
  });

  it('картинка не из data:image отклоняется (javascript:, http:)', () => {
    const p = structuredClone(sample) as any;
    p.scenes[0].characters[0].image = { type: 'custom', data: 'javascript:alert(1)' };
    expect(key(() => validateProject(p))).toBe('error.fileInvalid');
    p.scenes[0].characters[0].image = { type: 'custom', data: 'https://evil.example/x.png' };
    expect(key(() => validateProject(p))).toBe('error.fileInvalid');
  });

  it('вложенность «Повторить» больше 3 уровней отклоняется', () => {
    const p = structuredClone(sample) as any;
    const r = (c: unknown[]) => ({ type: 'REPEAT', value: 2, children: c });
    p.scenes[0].characters[0].scripts[0].blocks = [r([r([r([r([])])])])];
    expect(key(() => validateProject(p))).toBe('error.fileInvalid');
  });

  it('больше 6 сцен и 12 персонажей не принимается', () => {
    const p = structuredClone(sample) as any;
    p.scenes = Array.from({ length: 7 }, () => structuredClone(sample.scenes[0]));
    expect(key(() => validateProject(p))).toBe('error.fileInvalid');
  });

  it('повторяющиеся id исправляются', () => {
    const p = structuredClone(sample) as any;
    p.scenes.push(structuredClone(sample.scenes[0]));
    const v = validateProject(p);
    expect(v.scenes[0].id).not.toBe(v.scenes[1].id);
  });
});

import { beforeAll, describe, expect, it } from 'vitest';
import { TEMPLATES, buildTemplate } from '../src/templates';
import { validateProject } from '../src/model/validate';
import { getLibItem, loadLibrary } from '../src/library';
import { canInsert } from '../src/model/tree';
import type { Block } from '../src/model/types';

beforeAll(() => loadLibrary());

describe('Заготовки', () => {
  it('их не меньше 6, кроме пустой', () => {
    expect(TEMPLATES.filter((t) => t.id !== 'empty').length).toBeGreaterThanOrEqual(6);
  });

  for (const tpl of TEMPLATES) {
    it(`«${tpl.id}» собирается на всех языках и проходит проверку файла`, () => {
      for (const lang of ['ky', 'ru', 'en']) {
        const p = buildTemplate(tpl.id, lang);
        const v = validateProject(JSON.parse(JSON.stringify(p)));
        expect(v.scenes.length).toBe(p.scenes.length);
        for (const s of p.scenes) {
          if (s.background.type === 'library') expect(getLibItem(s.background.id), s.background.id).toBeTruthy();
          for (const c of s.characters) {
            if (c.image.type === 'library') expect(getLibItem(c.image.id), c.image.id).toBeTruthy();
            expect(c.name).not.toBe(c.image.type === 'library' ? c.image.id : '');
            // Каждый скрипт собран по правилам стыковки
            for (const sc of c.scripts) {
              const built: Block[] = [];
              for (const b of sc.blocks) {
                expect(canInsert(built.length ? built : [b], [], built.length ? built.length : 0, [b]) || built.length === 0, `${tpl.id}/${b.type}`).toBe(true);
                built.push(b);
              }
            }
          }
        }
      }
    });
  }
});

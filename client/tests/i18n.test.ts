import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BLOCK_DEFS, CATEGORIES } from '../src/model/blocks';

const dir = join(__dirname, '../src/i18n/locales');
const dicts = Object.fromEntries(
  readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => [f.replace('.json', ''), JSON.parse(readFileSync(join(dir, f), 'utf8')) as Record<string, string>]),
);

function walk(d: string): string[] {
  return readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?)$/.test(f) ? [p] : [];
  });
}

describe('Переводы', () => {
  it('три языка: кыргызский, русский, английский', () => {
    expect(Object.keys(dicts).sort()).toEqual(['en', 'ky', 'ru']);
  });

  it('у всех словарей одинаковый набор ключей и нет пустых строк', () => {
    const base = Object.keys(dicts.ru).sort();
    for (const [code, d] of Object.entries(dicts)) {
      expect(Object.keys(d).sort(), code).toEqual(base);
      for (const [k, v] of Object.entries(d)) expect(v.trim(), `${code}:${k}`).not.toBe('');
    }
  });

  it('каждый ключ из кода есть в словаре', () => {
    const src = walk(join(__dirname, '../src'));
    const keys = new Set<string>();
    for (const f of src) {
      const text = readFileSync(f, 'utf8');
      for (const m of text.matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g)) if (!m[1].endsWith('.')) keys.add(m[1]);
      for (const m of text.matchAll(/(?:showToast|btn\([^,]+,)\s*'([a-z]+\.[a-zA-Z0-9_.]+)'/g)) keys.add(m[1]);
      for (const m of text.matchAll(/'(error\.[a-zA-Z]+)'/g)) keys.add(m[1]);
    }
    const missing = [...keys].filter((k) => !(k in dicts.ru));
    expect(missing).toEqual([]);
  });

  it('у каждого блока есть название и описание, у категорий — подписи', () => {
    for (const d of BLOCK_DEFS) {
      expect(dicts.ru['block.' + d.type]).toBeTruthy();
      expect(dicts.ru['help.' + d.type]).toBeTruthy();
    }
    for (const c of CATEGORIES) expect(dicts.ru['cat.' + c]).toBeTruthy();
  });

  it('кыргызский словарь использует буквы ң, ө, ү', () => {
    const all = Object.values(dicts.ky).join(' ');
    for (const ch of ['ң', 'ө', 'ү']) expect(all).toContain(ch);
  });

  it('ключи ошибок сервера переведены', () => {
    const server = readFileSync(join(__dirname, '../../server/public/api/index.php'), 'utf8');
    const keys = new Set([...server.matchAll(/'(error\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    expect([...keys].filter((k) => !(k in dicts.ru))).toEqual([]);
  });
});

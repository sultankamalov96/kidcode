import { describe, expect, it } from 'vitest';
import { createBlock as b } from '../src/model/factory';
import { canInsert, cutTail, findPath, insertAt } from '../src/model/tree';

describe('Цепочки блоков', () => {
  const chain = () => [b('START_FLAG'), b('MOVE_RIGHT'), b('REPEAT'), b('HOP'), b('END')];

  it('потянуть блок из середины — уходят все блоки правее', () => {
    const c = chain();
    const { rest, tail } = cutTail(c, [2]);
    expect(rest.map((x) => x.type)).toEqual(['START_FLAG', 'MOVE_RIGHT']);
    expect(tail.map((x) => x.type)).toEqual(['REPEAT', 'HOP', 'END']);
    expect(c).toHaveLength(5); // не мутирует
  });

  it('вставка в середину раздвигает цепочку', () => {
    const c = chain();
    const r = insertAt(c, [], 2, [b('SAY'), b('WAIT')]);
    expect(r.map((x) => x.type)).toEqual(['START_FLAG', 'MOVE_RIGHT', 'SAY', 'WAIT', 'REPEAT', 'HOP', 'END']);
  });

  it('вставка внутрь «Повторить»', () => {
    const c = chain();
    const r = insertAt(c, [2], 0, [b('TURN_CW')]);
    expect(r[2].children?.[0].type).toBe('TURN_CW');
    expect(findPath(r, r[2].children![0].id)).toEqual([2, 0]);
  });

  it('события только в начало, красные только в конец', () => {
    const c = chain();
    expect(canInsert(c, [], 1, [b('START_TAP')])).toBe(false);
    expect(canInsert(c, [], 0, [b('START_TAP')])).toBe(false); // уже есть событие
    expect(canInsert([b('MOVE_UP')], [], 0, [b('START_TAP')])).toBe(true);
    expect(canInsert(c, [], 2, [b('FOREVER')])).toBe(false);
    expect(canInsert(c, [], 5, [b('WAIT')])).toBe(false); // после «Конец»
    expect(canInsert([b('MOVE_UP')], [], 1, [b('FOREVER')])).toBe(true);
    expect(canInsert(c, [], 0, [b('MOVE_UP')])).toBe(false); // перед событием
  });

  it('«Отправить сообщение» ставится в любое место', () => {
    const c = chain();
    expect(canInsert(c, [], 1, [b('SEND_MESSAGE')])).toBe(true);
    expect(canInsert(c, [2], 0, [b('SEND_MESSAGE')])).toBe(true);
  });

  it('внутрь «Повторить» нельзя события и красные', () => {
    const c = chain();
    expect(canInsert(c, [2], 0, [b('END')])).toBe(false);
    expect(canInsert(c, [2], 0, [b('START_FLAG')])).toBe(false);
  });

  it('не больше 3 уровней «Повторить»', () => {
    const r3 = b('REPEAT');
    const r2 = { ...b('REPEAT'), children: [r3] };
    const r1 = { ...b('REPEAT'), children: [r2] };
    const s = [r1];
    expect(canInsert(s, [0, 0, 0], 0, [b('HOP')])).toBe(true);
    expect(canInsert(s, [0, 0, 0], 0, [b('REPEAT')])).toBe(false);
    expect(canInsert([b('MOVE_UP')], [], 1, [r1])).toBe(true);
    expect(canInsert(s, [0], 1, [r2])).toBe(true);
    expect(canInsert(s, [0], 1, [r1])).toBe(false);
  });
});

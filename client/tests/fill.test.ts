import { describe, expect, it } from 'vitest';
import { floodFill } from '../src/paint/fill';

function img(w: number, h: number) {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
}

describe('Заливка', () => {
  it('заливает замкнутую область и не выходит за контур', () => {
    const im = img(10, 10);
    // Чёрная рамка 2..7
    for (let i = 2; i <= 7; i++) for (const [x, y] of [[i, 2], [i, 7], [2, i], [7, i]]) {
      const k = (y * 10 + x) * 4;
      im.data[k + 3] = 255;
    }
    floodFill(im, 4, 4, '#ff0000');
    const at = (x: number, y: number) => Array.from(im.data.slice((y * 10 + x) * 4, (y * 10 + x) * 4 + 4));
    expect(at(4, 4)).toEqual([255, 0, 0, 255]);
    expect(at(6, 6)).toEqual([255, 0, 0, 255]);
    expect(at(0, 0)).toEqual([0, 0, 0, 0]);
    expect(at(2, 2)).toEqual([0, 0, 0, 255]);
  });
});

// Заливка области по похожему цвету (scanline). Чистая функция над ImageData — покрыта тестом.
export function hexToRgba(hex: string): [number, number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 255];
}

export function floodFill(img: { data: Uint8ClampedArray; width: number; height: number }, sx: number, sy: number, color: string, tolerance = 40) {
  const { data, width: w, height: h } = img;
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
  const [r, g, b, a] = hexToRgba(color);
  const i0 = (sy * w + sx) * 4;
  const tr = data[i0], tg = data[i0 + 1], tb = data[i0 + 2], ta = data[i0 + 3];
  if (Math.abs(tr - r) + Math.abs(tg - g) + Math.abs(tb - b) + Math.abs(ta - a) === 0) return;
  const match = (i: number) => {
    // Прозрачные пиксели совпадают между собой независимо от RGB
    if (ta < 16 && data[i + 3] < 16) return true;
    return Math.abs(data[i] - tr) + Math.abs(data[i + 1] - tg) + Math.abs(data[i + 2] - tb) + Math.abs(data[i + 3] - ta) <= tolerance;
  };
  const seen = new Uint8Array(w * h);
  const stack: number[] = [sx, sy];
  while (stack.length) {
    const y = stack.pop()!;
    let x = stack.pop()!;
    while (x >= 0 && !seen[y * w + x] && match((y * w + x) * 4)) x--;
    x++;
    let up = false;
    let down = false;
    while (x < w && !seen[y * w + x] && match((y * w + x) * 4)) {
      const i = (y * w + x) * 4;
      data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = a;
      seen[y * w + x] = 1;
      if (y > 0) {
        const m = !seen[(y - 1) * w + x] && match(((y - 1) * w + x) * 4);
        if (m && !up) { stack.push(x, y - 1); up = true; } else if (!m) up = false;
      }
      if (y < h - 1) {
        const m = !seen[(y + 1) * w + x] && match(((y + 1) * w + x) * 4);
        if (m && !down) { stack.push(x, y + 1); down = true; } else if (!m) down = false;
      }
      x++;
    }
  }
}

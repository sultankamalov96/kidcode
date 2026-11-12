// Библиотека фонов 4:3 (viewBox 0 0 480 360). Нарисованы с нуля (свой контент, CC0).
import type { LibItem } from './types';

let gid = 0;
const sky = (top: string, bottom: string) => {
  const id = `g${gid++}`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="480" height="360" fill="url(#${id})"/>`;
};
const ground = (c: string, y = 270, curve = 0) =>
  `<path d="M0 ${y} Q240 ${y - curve} 480 ${y} L480 360 L0 360Z" fill="${c}"/>`;
const sun = (x = 400, y = 60, c = '#ffd54f') => `<circle cx="${x}" cy="${y}" r="30" fill="${c}"/>`;
const cloud = (x: number, y: number, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".9"><ellipse cx="0" cy="0" rx="30" ry="16"/><ellipse cx="24" cy="-8" rx="22" ry="18"/><ellipse cx="46" cy="2" rx="24" ry="14"/></g>`;
const tree = (x: number, y: number, s = 1, c = '#43a047') =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-6" y="-10" width="12" height="40" fill="#795548"/><circle cx="0" cy="-30" r="30" fill="${c}"/></g>`;
const pine = (x: number, y: number, s = 1, c = '#2e7d32') =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-5" y="0" width="10" height="20" fill="#5d4037"/><path d="M0 -70 L28 0 L-28 0Z" fill="${c}"/><path d="M0 -90 L22 -36 L-22 -36Z" fill="${c}"/></g>`;
const mountains = (c: string, snow = true, base = 260) =>
  `<path d="M-20 ${base} L80 110 L170 ${base} L260 80 L370 ${base} L440 130 L520 ${base}Z" fill="${c}"/>` +
  (snow ? `<path d="M80 110 L60 140 L90 135 L100 145Z M260 80 L232 122 L262 112 L285 125Z M440 130 L425 150 L445 147 L455 155Z" fill="#fff"/>` : '');
const stars = (n: number) =>
  Array.from({ length: n }, (_, i) => `<circle cx="${(i * 137) % 480}" cy="${(i * 89) % 300}" r="${1 + (i % 3)}" fill="#fff" opacity="${0.5 + (i % 5) / 10}"/>`).join('');
const yurt = (x: number, y: number, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-40" y="-30" width="80" height="34" fill="#f5ebe0"/><path d="M-44 -28 Q0 -78 44 -28Z" fill="#fefae0"/><rect x="-40" y="-20" width="80" height="5" fill="#c1121f"/><path d="M-10 4 L-10 -16 L10 -16 L10 4Z" fill="#c1121f"/></g>`;

const B: Array<[string, string, string, string, string]> = [
  ['park', 'Парк', 'Парк', 'Park',
    sky('#81d4fa', '#e1f5fe') + sun() + cloud(80, 60) + cloud(250, 90, 0.8) + ground('#7cb342', 250, 30) +
    tree(60, 240) + tree(420, 250, 1.2) + `<path d="M180 360 Q240 280 300 250" stroke="#d7ccc8" stroke-width="40" fill="none"/>` +
    `<rect x="300" y="236" width="70" height="8" fill="#8d6e63"/><rect x="306" y="244" width="6" height="18" fill="#5d4037"/><rect x="358" y="244" width="6" height="18" fill="#5d4037"/>`],
  ['forest', 'Токой', 'Лес', 'Forest',
    sky('#a5d6a7', '#e8f5e9') + ground('#558b2f', 270) +
    [20, 90, 160, 330, 400, 460].map((x, i) => pine(x, 240 + (i % 2) * 20, 1 + (i % 3) * 0.2, i % 2 ? '#2e7d32' : '#388e3c')).join('') +
    tree(250, 260, 0.9, '#689f38')],
  ['classroom', 'Класс', 'Класс', 'Classroom',
    `<rect width="480" height="360" fill="#fff3e0"/><rect y="270" width="480" height="90" fill="#bcaaa4"/>` +
    `<rect x="110" y="50" width="260" height="140" rx="6" fill="#2e7d32" stroke="#8d6e63" stroke-width="10"/>` +
    `<text x="140" y="110" font-size="30" fill="#fff" font-family="sans-serif">2 + 2 = 4</text><text x="140" y="160" font-size="26" fill="#fff" font-family="sans-serif">А Б В Ң Ө Ү</text>` +
    `<rect x="20" y="60" width="70" height="90" fill="#bbdefb" stroke="#fff" stroke-width="6"/><circle cx="420" cy="80" r="26" fill="#fff" stroke="#2b2b3a" stroke-width="4"/>` +
    `<rect x="60" y="250" width="120" height="14" fill="#a1887f"/><rect x="300" y="250" width="120" height="14" fill="#a1887f"/>`],
  ['room', 'Бөлмө', 'Комната', 'Bedroom',
    `<rect width="480" height="360" fill="#e1bee7"/><rect y="280" width="480" height="80" fill="#a1887f"/>` +
    `<rect x="40" y="60" width="100" height="90" fill="#b3e5fc" stroke="#fff" stroke-width="8"/>` +
    `<rect x="280" y="210" width="170" height="70" rx="10" fill="#7986cb"/><rect x="280" y="190" width="50" height="40" rx="10" fill="#fff"/>` +
    `<rect x="180" y="80" width="60" height="70" fill="#fff59d" stroke="#8d6e63" stroke-width="5"/><ellipse cx="240" cy="320" rx="120" ry="24" fill="#f48fb1" opacity=".7"/>`],
  ['city', 'Шаар', 'Город', 'City',
    sky('#90caf9', '#e3f2fd') + sun(60, 60) +
    [[10, 120, 70, '#78909c'], [90, 80, 80, '#90a4ae'], [180, 140, 60, '#607d8b'], [250, 60, 90, '#b0bec5'], [350, 110, 60, '#78909c'], [420, 90, 60, '#90a4ae']]
      .map(([x, y, w, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${280 - (y as number)}" fill="${c}"/>` +
        Array.from({ length: 6 }, (_, i) => `<rect x="${(x as number) + 10 + (i % 2) * ((w as number) / 2)}" y="${(y as number) + 14 + Math.floor(i / 2) * 30}" width="12" height="16" fill="#fff59d"/>`).join('')).join('') +
    `<rect y="280" width="480" height="80" fill="#455a64"/><path d="M0 320 L480 320" stroke="#fff" stroke-width="5" stroke-dasharray="30 20"/>`],
  ['beach', 'Жээк', 'Пляж', 'Beach',
    sky('#4fc3f7', '#e1f5fe') + sun(80, 60) + cloud(300, 60) +
    `<rect y="200" width="480" height="70" fill="#29b6f6"/><path d="M0 210 Q30 200 60 210 T120 210 T180 210 T240 210 T300 210 T360 210 T420 210 T480 210" stroke="#fff" stroke-width="4" fill="none"/>` +
    ground('#ffe082', 260, 20) + `<path d="M380 300 Q390 200 420 180" stroke="#8d6e63" stroke-width="12" fill="none"/><path d="M420 180 Q380 160 350 190 M420 180 Q450 150 470 180 M420 180 Q420 140 390 140" stroke="#43a047" stroke-width="10" fill="none" stroke-linecap="round"/>`],
  ['underwater', 'Суу астында', 'Под водой', 'Underwater',
    sky('#0288d1', '#01579b') + ground('#ffe082', 310, 20) +
    `<path d="M60 320 Q40 260 70 220 Q90 260 70 320 M100 320 Q120 250 100 200" stroke="#26a69a" stroke-width="10" fill="none"/>` +
    `<path d="M380 320 Q370 270 400 230 Q410 270 400 320" stroke="#66bb6a" stroke-width="10" fill="none"/>` +
    [[200, 80, 8], [230, 140, 5], [320, 60, 10], [150, 200, 6], [420, 120, 7]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#b3e5fc" stroke-width="2"/>`).join('') +
    `<path d="M260 320 L280 296 L300 320Z" fill="#ff8a65"/>`],
  ['space', 'Космос', 'Космос', 'Space',
    `<rect width="480" height="360" fill="#1a1440"/>` + stars(70) +
    `<circle cx="380" cy="90" r="40" fill="#ffb74d"/><ellipse cx="380" cy="90" rx="64" ry="12" fill="none" stroke="#ffe0b2" stroke-width="5"/>` +
    `<circle cx="90" cy="260" r="60" fill="#5c6bc0"/><circle cx="70" cy="240" r="10" fill="#3f51b5"/><circle cx="110" cy="280" r="14" fill="#3f51b5"/>`],
  ['moon', 'Ай', 'Луна', 'Moon',
    `<rect width="480" height="360" fill="#0d0b26"/>` + stars(60) + `<circle cx="380" cy="80" r="34" fill="#4fc3f7"/><path d="M360 70 Q380 60 390 80 Q370 90 360 70Z" fill="#66bb6a"/>` +
    ground('#bdbdbd', 260, 40) + [[100, 300, 30], [300, 320, 20], [400, 290, 14]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${(r as number) / 3}" fill="#9e9e9e"/>`).join('')],
  ['desert', 'Чөл', 'Пустыня', 'Desert',
    sky('#ffcc80', '#fff3e0') + sun(400, 70, '#ff9800') + ground('#ffb74d', 240, 40) + ground('#ffa726', 290, -30) +
    `<g transform="translate(120 250)" fill="#43a047"><rect x="-8" y="-60" width="16" height="70" rx="8"/><rect x="-28" y="-40" width="10" height="30" rx="5"/><rect x="-28" y="-18" width="26" height="10" rx="5"/><rect x="18" y="-50" width="10" height="26" rx="5"/><rect x="4" y="-30" width="24" height="10" rx="5"/></g>`],
  ['winter', 'Кыш', 'Зима', 'Winter',
    sky('#b3e5fc', '#e1f5fe') + ground('#fafafa', 250, 30) +
    [40, 410].map((x) => pine(x, 250, 1.2, '#2e7d32') + `<path d="M${x} 166 L${x + 14} 200 L${x - 14} 200Z" fill="#fff"/>`).join('') +
    `<circle cx="250" cy="270" r="30" fill="#fff" stroke="#cfd8dc" stroke-width="3"/><circle cx="250" cy="220" r="22" fill="#fff" stroke="#cfd8dc" stroke-width="3"/><path d="M250 222 L270 226 L250 228Z" fill="#ff7043"/>` +
    Array.from({ length: 40 }, (_, i) => `<circle cx="${(i * 97) % 480}" cy="${(i * 53) % 240}" r="3" fill="#fff"/>`).join('')],
  ['mountains', 'Тоолор', 'Горы', 'Mountains',
    sky('#64b5f6', '#e3f2fd') + cloud(60, 50) + mountains('#78909c') + ground('#8bc34a', 270, 20) + pine(60, 280, 0.6) + pine(420, 290, 0.7)],
  ['jailoo', 'Жайлоо', 'Жайлоо', 'Summer pasture',
    sky('#4fc3f7', '#e1f5fe') + sun(70, 60) + mountains('#90a4ae', true, 220) + ground('#9ccc65', 220, 10) + ground('#8bc34a', 280, -20) +
    yurt(340, 250, 1.1) + yurt(420, 236, 0.7) +
    Array.from({ length: 18 }, (_, i) => `<circle cx="${20 + i * 26}" cy="${300 + (i % 3) * 14}" r="4" fill="${['#f06292', '#ffeb3b', '#fff'][i % 3]}"/>`).join('')],
  ['lake', 'Көл', 'Озеро', 'Lake',
    sky('#81d4fa', '#e1f5fe') + mountains('#7e8fa3', true, 200) +
    `<rect y="190" width="480" height="100" fill="#1e88e5"/><path d="M40 220 L120 220 M200 240 L300 240 M340 210 L440 210" stroke="#90caf9" stroke-width="4"/>` +
    ground('#ffe082', 290, 10) + pine(30, 300, 0.6) + pine(450, 300, 0.7)],
  ['farm', 'Ферма', 'Ферма', 'Farm',
    sky('#81d4fa', '#e1f5fe') + sun(400, 60) + ground('#9ccc65', 240, 20) +
    `<rect x="60" y="150" width="120" height="100" fill="#d32f2f"/><path d="M50 156 L120 100 L190 156Z" fill="#8d6e63"/><rect x="100" y="190" width="40" height="60" fill="#fff"/>` +
    Array.from({ length: 12 }, (_, i) => `<rect x="${220 + i * 22}" y="230" width="6" height="40" fill="#fff"/>`).join('') + `<rect x="220" y="240" width="250" height="6" fill="#fff"/>`],
  ['night', 'Түн', 'Ночь', 'Night',
    sky('#0d47a1', '#311b92') + stars(40) + `<circle cx="390" cy="70" r="30" fill="#fff9c4"/><circle cx="378" cy="62" r="28" fill="#1a237e" opacity=".0"/>` +
    ground('#1b5e20', 270, 30) + yurt(120, 270, 1) + `<rect x="112" y="248" width="16" height="12" fill="#ffeb3b"/>` + pine(400, 280, 0.8, '#1b5e20')],
  ['playground', 'Оюн аянты', 'Детская площадка', 'Playground',
    sky('#90caf9', '#e3f2fd') + cloud(300, 50) + ground('#aed581', 260) +
    `<path d="M60 260 L60 140 L100 140 L180 260" stroke="#ef5350" stroke-width="10" fill="none"/><rect x="50" y="130" width="60" height="12" fill="#ffca28"/>` +
    `<path d="M280 260 L300 140 L380 140 L400 260 M300 140 L300 200 M380 140 L380 200" stroke="#5c6bc0" stroke-width="8" fill="none"/><rect x="288" y="200" width="24" height="6" fill="#8d6e63"/><rect x="368" y="200" width="24" height="6" fill="#8d6e63"/>`],
  ['stadium', 'Стадион', 'Стадион', 'Stadium',
    sky('#64b5f6', '#e3f2fd') + `<rect y="110" width="480" height="60" fill="#90a4ae"/>` +
    Array.from({ length: 40 }, (_, i) => `<circle cx="${8 + i * 12}" cy="${130 + (i % 2) * 18}" r="5" fill="${['#ef5350', '#ffeb3b', '#42a5f5', '#66bb6a'][i % 4]}"/>`).join('') +
    `<rect y="170" width="480" height="190" fill="#43a047"/><path d="M240 170 L240 360" stroke="#fff" stroke-width="4"/><circle cx="240" cy="265" r="40" fill="none" stroke="#fff" stroke-width="4"/>`],
  ['castle', 'Сепил', 'Замок', 'Castle',
    sky('#ce93d8', '#f3e5f5') + ground('#7cb342', 280) +
    `<rect x="140" y="130" width="200" height="150" fill="#b0bec5"/><rect x="110" y="90" width="60" height="190" fill="#90a4ae"/><rect x="310" y="90" width="60" height="190" fill="#90a4ae"/>` +
    `<path d="M104 92 L140 40 L176 92Z M304 92 L340 40 L376 92Z" fill="#e53935"/><path d="M210 280 L210 210 Q240 180 270 210 L270 280Z" fill="#5d4037"/>`],
  ['garden', 'Бак', 'Сад', 'Garden',
    sky('#b3e5fc', '#e1f5fe') + ground('#8bc34a', 230) + tree(80, 220, 1.1, '#558b2f') + tree(400, 220, 1.1, '#558b2f') +
    Array.from({ length: 10 }, (_, i) => `<circle cx="${60 + (i * 37) % 60}" cy="${170 + (i * 13) % 50}" r="6" fill="#e53935"/>`).join('') +
    Array.from({ length: 14 }, (_, i) => `<g transform="translate(${30 + i * 32} ${300 + (i % 2) * 16})"><circle r="8" fill="${['#f06292', '#ffeb3b', '#ba68c8'][i % 3]}"/><circle r="3" fill="#fff59d"/></g>`).join('')],
  ['sea', 'Деңиз', 'Море', 'Sea',
    sky('#4fc3f7', '#e1f5fe') + sun(80, 70) + cloud(300, 70) + `<rect y="200" width="480" height="160" fill="#0277bd"/>` +
    [220, 250, 290, 330].map((y, i) => `<path d="M0 ${y} Q30 ${y - 8} 60 ${y} T120 ${y} T180 ${y} T240 ${y} T300 ${y} T360 ${y} T420 ${y} T480 ${y}" stroke="#4fc3f7" stroke-width="3" fill="none" transform="translate(${i * 15} 0)"/>`).join('')],
  ['autumn', 'Күз', 'Осень', 'Autumn',
    sky('#ffe0b2', '#fff8e1') + ground('#a1887f', 260, 20) + tree(90, 250, 1.2, '#ff8f00') + tree(250, 250, 1, '#e65100') + tree(410, 250, 1.3, '#fbc02d') +
    Array.from({ length: 24 }, (_, i) => `<ellipse cx="${(i * 71) % 480}" cy="${270 + (i * 29) % 80}" rx="6" ry="3" fill="${['#ff8f00', '#e65100', '#fbc02d'][i % 3]}"/>`).join('')],
];

export const BACKGROUNDS: LibItem[] = B.map(([id, ky, ru, en, svg]) => ({
  id,
  category: 'backgrounds',
  names: { ky, ru, en },
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice">${svg}</svg>`,
}));

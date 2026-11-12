// Пиктограммы блоков. Свои рисунки, viewBox 0 0 40 40, белые на цвете категории.
import type { ReactElement } from 'react';
import type { BlockType } from '../model/types';

const S = { fill: 'none', stroke: '#fff', strokeWidth: 3.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const F = { fill: '#fff' } as const;

const arrow = (rot: number) => (
  <g transform={`rotate(${rot} 20 20)`}>
    <path d="M6 20 H30" {...S} />
    <path d="M22 11 L32 20 L22 29" {...S} />
  </g>
);

const flag = (
  <g>
    <path d="M10 34 V6" {...S} />
    <path d="M11 7 Q18 3 24 7 T34 7 V21 Q28 25 24 21 T11 21Z" fill="#3ccf6e" stroke="#fff" strokeWidth={2.5} strokeLinejoin="round" />
  </g>
);

const envelope = (fill: string) => (
  <g>
    <rect x="5" y="10" width="30" height="21" rx="3" fill={fill} stroke="#fff" strokeWidth={2.5} />
    <path d="M6 12 L20 23 L34 12" {...S} strokeWidth={2.5} />
  </g>
);

export const ICONS: Record<BlockType, (value?: unknown) => ReactElement> = {
  START_FLAG: () => flag,
  START_TAP: () => (
    <g>
      <path d="M17 33 V14 Q17 11 20 11 Q23 11 23 14 V22 L30 23 Q33 24 32 28 L30 34" {...S} />
      <path d="M11 9 L14 12 M20 3 V7 M29 9 L26 12" {...S} strokeWidth={2.5} />
    </g>
  ),
  START_BUMP: () => (
    <g>
      <circle cx="11" cy="22" r="7" {...F} />
      <circle cx="29" cy="22" r="7" {...F} />
      <path d="M20 8 L18 14 L22 14 L20 20" {...S} strokeWidth={2.5} />
    </g>
  ),
  START_MESSAGE: () => (
    <g>
      {envelope('rgba(255,255,255,.25)')}
      <path d="M14 36 L20 31 L26 36" {...S} strokeWidth={2.5} />
    </g>
  ),
  SEND_MESSAGE: () => (
    <g>
      {envelope('rgba(255,255,255,.25)')}
      <path d="M33 4 L38 9 L33 14" {...S} strokeWidth={2.5} />
    </g>
  ),
  MOVE_RIGHT: () => arrow(0),
  MOVE_LEFT: () => arrow(180),
  MOVE_UP: () => arrow(-90),
  MOVE_DOWN: () => arrow(90),
  TURN_CW: () => (
    <g>
      <path d="M31 22 A11 11 0 1 1 25 10" {...S} />
      <path d="M22 4 L28 10 L21 14" {...S} />
    </g>
  ),
  TURN_CCW: () => (
    <g>
      <path d="M9 22 A11 11 0 1 0 15 10" {...S} />
      <path d="M18 4 L12 10 L19 14" {...S} />
    </g>
  ),
  HOP: () => (
    <g>
      <path d="M5 33 Q20 -4 35 33" {...S} strokeDasharray="4 4" />
      <path d="M4 35 H36" {...S} />
      <circle cx="20" cy="10" r="4" {...F} />
    </g>
  ),
  GO_HOME: () => (
    <g>
      <path d="M6 20 L20 7 L34 20" {...S} />
      <path d="M10 18 V33 H30 V18" {...S} />
      <rect x="17" y="24" width="6" height="9" {...F} />
    </g>
  ),
  RANDOM_MOVE: () => (
    <g>
      <rect x="9" y="9" width="22" height="22" rx="5" fill="rgba(255,255,255,.3)" stroke="#fff" strokeWidth={2.5} />
      <circle cx="15" cy="15" r="2.3" {...F} /><circle cx="25" cy="25" r="2.3" {...F} /><circle cx="20" cy="20" r="2.3" {...F} />
      <path d="M20 2 V6 M20 34 V38 M2 20 H6 M34 20 H38" {...S} strokeWidth={2.5} />
    </g>
  ),
  GO_TO: () => (
    <g>
      <path d="M4 12 H36 M4 22 H36 M4 32 H36 M12 4 V36 M22 4 V36 M32 4 V36" stroke="#fff" strokeOpacity={0.45} strokeWidth={1.5} />
      <path d="M27 6 C21 6 18 10 18 14 C18 20 27 28 27 28 C27 28 36 20 36 14 C36 10 33 6 27 6Z" {...F} />
      <circle cx="27" cy="14" r="3" fill="#4f9dff" />
      <path d="M5 34 L14 26" {...S} strokeWidth={2.5} strokeDasharray="3 3" />
    </g>
  ),
  SAY: () => (
    <g>
      <path d="M6 8 H34 Q36 8 36 10 V25 Q36 27 34 27 H17 L10 34 V27 H6 Q4 27 4 25 V10 Q4 8 6 8Z" fill="rgba(255,255,255,.25)" stroke="#fff" strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M11 15 H29 M11 20 H23" {...S} strokeWidth={2.5} />
    </g>
  ),
  GROW: () => (
    <g>
      <rect x="6" y="6" width="28" height="28" rx="3" {...S} strokeWidth={2.5} strokeDasharray="4 3" />
      <path d="M13 27 L27 13 M19 13 H27 V21" {...S} />
    </g>
  ),
  SHRINK: () => (
    <g>
      <rect x="6" y="6" width="28" height="28" rx="3" {...S} strokeWidth={2.5} strokeDasharray="4 3" />
      <path d="M27 13 L13 27 M13 19 V27 H21" {...S} />
    </g>
  ),
  RESET_SIZE: () => (
    <g>
      <rect x="10" y="10" width="20" height="20" rx="3" {...S} />
      <text x="20" y="25" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" fontFamily="Nunito, sans-serif">1:1</text>
    </g>
  ),
  HIDE: () => (
    <g>
      <path d="M4 20 Q20 6 36 20 Q20 34 4 20Z" {...S} strokeWidth={2.5} />
      <circle cx="20" cy="20" r="5" {...F} />
      <path d="M7 33 L33 7" {...S} />
    </g>
  ),
  SHOW: () => (
    <g>
      <path d="M4 20 Q20 6 36 20 Q20 34 4 20Z" {...S} strokeWidth={2.5} />
      <circle cx="20" cy="20" r="6" {...F} />
    </g>
  ),
  NEXT_FRAME: () => (
    <g>
      <rect x="4" y="9" width="17" height="22" rx="2" fill="rgba(255,255,255,.3)" stroke="#fff" strokeWidth={2.5} />
      <rect x="19" y="9" width="17" height="22" rx="2" fill="rgba(255,255,255,.3)" stroke="#fff" strokeWidth={2.5} />
      <circle cx="12.5" cy="16" r="3" {...F} />
      <path d="M12.5 19 V25 M9 28 L12.5 25 L16 28" {...S} strokeWidth={2} />
      <circle cx="27.5" cy="16" r="3" {...F} />
      <path d="M27.5 19 V25 M24 22 L27.5 21 L31 23 M24 29 L27.5 25 L30 28" {...S} strokeWidth={2} />
    </g>
  ),
  PLAY_SOUND: () => (
    <g>
      <path d="M6 15 H12 L20 8 V32 L12 25 H6Z" {...F} />
      <path d="M25 14 Q29 20 25 26 M29 10 Q36 20 29 30" {...S} strokeWidth={2.5} />
    </g>
  ),
  PLAY_RECORDING: () => (
    <g>
      <rect x="14" y="4" width="12" height="20" rx="6" {...F} />
      <path d="M9 18 Q9 29 20 29 Q31 29 31 18 M20 29 V36 M14 36 H26" {...S} strokeWidth={2.5} />
    </g>
  ),
  WAIT: () => (
    <g>
      <path d="M11 5 H29 M11 35 H29 M13 5 Q13 16 20 20 Q13 24 13 35 M27 5 Q27 16 20 20 Q27 24 27 35" {...S} strokeWidth={2.5} />
      <path d="M15 32 Q20 27 25 32Z" {...F} />
    </g>
  ),
  WAIT_TAP: () => (
    <g>
      <path d="M11 4 H25 M11 36 H25 M13 4 Q13 14 18 18 Q13 22 13 36 M23 4 Q23 14 18 18 Q23 22 23 36" {...S} strokeWidth={2.2} />
      <path d="M25 37 V24 Q25 22 27 22 Q29 22 29 24 V29 L34 30 Q36 31 35.5 33 L34.5 37" {...S} strokeWidth={2.2} />
    </g>
  ),
  SPEED: (v) => {
    const n = Number(v ?? 1);
    return (
      <g>
        <path d="M5 30 A15 15 0 0 1 35 30" {...S} />
        <path d={n === 0 ? 'M20 30 L10 22' : n === 2 ? 'M20 30 L30 22' : 'M20 30 L20 17'} {...S} />
        <circle cx="20" cy="30" r="3" {...F} />
      </g>
    );
  },
  REPEAT: () => (
    <g>
      <path d="M30 14 A11 11 0 1 0 31 24" {...S} />
      <path d="M24 13 L31 14 L31 6" {...S} />
    </g>
  ),
  STOP: () => (
    <g>
      <path d="M13 4 H27 L36 13 V27 L27 36 H13 L4 27 V13Z" fill="rgba(255,255,255,.25)" stroke="#fff" strokeWidth={2.5} strokeLinejoin="round" />
      <rect x="14" y="14" width="12" height="12" rx="1" {...F} />
    </g>
  ),
  END: () => (
    <g>
      <rect x="9" y="9" width="22" height="22" rx="4" {...F} />
    </g>
  ),
  FOREVER: () => (
    <g>
      <path d="M20 20 C14 10 4 12 4 20 C4 28 14 30 20 20 C26 10 36 12 36 20 C36 28 26 30 20 20Z" {...S} />
    </g>
  ),
  GO_SCENE: () => (
    <g>
      <rect x="4" y="8" width="20" height="16" rx="2" {...S} strokeWidth={2.5} />
      <rect x="15" y="16" width="21" height="16" rx="2" fill="rgba(255,255,255,.35)" stroke="#fff" strokeWidth={2.5} />
      <path d="M8 34 L13 34 M10 31 L13 34 L10 37" {...S} strokeWidth={2} />
    </g>
  ),
};

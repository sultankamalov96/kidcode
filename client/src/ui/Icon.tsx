// Иконки интерфейса. Свои, viewBox 0 0 24 24, цвет — currentColor.
const P: Record<string, string> = {
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  redo: 'm15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6',
  stop: 'M6 6h12v12H6z',
  text: 'M5 6V4h14v2M12 4v16M9 20h6',
  grid: 'M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18',
  reset: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  exitFullscreen: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5a1.5 1.5 0 1 0 0-.01',
  save: 'M5 3h11l5 5v13H5zM8 3v6h8V3M8 21v-7h10v7',
  open: 'M3 7V5h7l2 2h9v12H3zM3 7h18',
  video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17v.5',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  close: 'M6 6l12 12M18 6 6 18',
  mic: 'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
  play: 'M7 4l13 8-13 8z',
  search: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5',
  upload: 'M12 16V4M6 10l6-6 6 6M4 20h16',
  brush: 'M3 21c3 0 5-1 5-4a3 3 0 0 0-3-3c-2 0-2 3-2 7zM9 13 20 2l2 2L11 15',
  cloud: 'M7 18a5 5 0 0 1-.6-10A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
  computer: 'M3 4h18v12H3zM8 20h8M12 16v4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  check: 'M4 12l5 5L20 6',
  backspace: 'M8 5h13v14H8l-6-7zM11 9l6 6M17 9l-6 6',
  logout: 'M15 4h5v16h-5M10 8l-4 4 4 4M6 12h11',
  fill: 'M5 11l7-7 8 8-7 7zM5 11h15M20 16s2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 2-4 2-4z',
  eraser: 'M8 20h12M4 15l9-9 6 6-8 8H8z',
  line: 'M5 19 19 5',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2',
  stamp: 'M9 3h6v5l3 3v3H6v-3l3-3zM4 17h16v4H4z',
  rect: 'M4 6h16v12H4z',
  circle: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z',
  triangle: 'M12 4l9 16H3z',
  select: 'M4 4h4M12 4h4M20 4v4M20 12v4M20 20h-4M12 20H8M4 20v-4M4 12V8',
  rotate: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',
  flip: 'M12 3v18M8 7 3 12l5 5zM16 7l5 5-5 5z',
  home: 'M3 11 12 4l9 7M5 10v10h14V10',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
};

export function Icon({ name, size = 24, filled = false }: { name: string; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ic">
      <path
        d={P[name] ?? ''}
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Зелёный флаг */
export function FlagIcon({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M10 36V5" stroke="#1d6b38" strokeWidth={4} strokeLinecap="round" />
      <path d="M11 6q7-4 13 0t10 0v15q-6 4-10 0t-13 0z" fill="#3ccf6e" stroke="#1d6b38" strokeWidth={2.5} strokeLinejoin="round" />
    </svg>
  );
}

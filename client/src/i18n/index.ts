// Словари лежат в ./locales/<код>.json. Новый язык = новый файл, код не меняется.
import { create } from 'zustand';

type Dict = Record<string, string>;
const files = import.meta.glob<{ default: Dict }>('./locales/*.json', { eager: true });

export const DICTS: Record<string, Dict> = {};
for (const [path, mod] of Object.entries(files)) {
  const code = path.match(/([a-z-]+)\.json$/i)?.[1];
  if (code) DICTS[code] = mod.default;
}

export const LANGS = Object.keys(DICTS)
  .sort((a, b) => Number(DICTS[a]['_meta.order'] ?? 99) - Number(DICTS[b]['_meta.order'] ?? 99))
  .map((code) => ({ code, name: DICTS[code]['_meta.name'] ?? code }));

const FALLBACK = 'ru';
const LS_KEY = 'kidcode.lang';

function detect(): string {
  try {
    const saved = localStorage.getItem(LS_KEY);
    if (saved && DICTS[saved]) return saved;
  } catch { /* */ }
  const nav = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : [];
  for (const l of nav) {
    const code = l.toLowerCase().split('-')[0];
    if (DICTS[code]) return code;
  }
  return FALLBACK;
}

interface LangState {
  lang: string;
  setLang(l: string): void;
}

export const useLang = create<LangState>((set) => ({
  lang: detect(),
  setLang: (l) => {
    if (!DICTS[l]) return;
    try { localStorage.setItem(LS_KEY, l); } catch { /* */ }
    document.documentElement.lang = l;
    set({ lang: l });
  },
}));

export function translate(lang: string, key: string, params?: Record<string, string | number>): string {
  let s = DICTS[lang]?.[key] ?? DICTS[FALLBACK]?.[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export function t(key: string, params?: Record<string, string | number>): string {
  return translate(useLang.getState().lang, key, params);
}

/** Хук: функция перевода, перерисовывает компонент при смене языка */
export function useT() {
  const lang = useLang((s) => s.lang);
  return (key: string, params?: Record<string, string | number>) => translate(lang, key, params);
}

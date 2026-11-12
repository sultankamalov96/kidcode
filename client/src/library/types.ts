export interface Names {
  ky: string;
  ru: string;
  en: string;
  [lang: string]: string;
}

export interface LibItem {
  id: string;
  category: string;
  names: Names;
  /** Встроенный SVG (свои рисунки) */
  svg?: string;
  /** Дополнительные кадры анимации (SVG) */
  frames?: string[];
  /** Файл с сервера (загружен через админ-панель) */
  url?: string;
}

export interface SoundItem {
  id: string;
  names: Names;
  url: string;
}

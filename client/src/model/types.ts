// Типы проекта. Формат совпадает с файлом проекта (раздел 5 ТЗ).

export const FORMAT_ID = 'kidcode-project';
export const FORMAT_VERSION = 1;
export const FILE_EXTENSION = '.kidcode';

/** Сцена — сетка 20×15 клеток. */
export const GRID_W = 20;
export const GRID_H = 15;
export const MAX_SCENES = 6;
export const MAX_CHARACTERS = 12;
export const MAX_RECORDINGS = 5;
export const MAX_REPEAT_DEPTH = 3;
/** Кадров анимации у персонажа, включая основной */
export const MAX_FRAMES = 8;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export type BlockType =
  // События
  | 'START_FLAG' | 'START_TAP' | 'START_BUMP' | 'START_MESSAGE' | 'SEND_MESSAGE'
  // Движение
  | 'MOVE_RIGHT' | 'MOVE_LEFT' | 'MOVE_UP' | 'MOVE_DOWN'
  | 'TURN_CW' | 'TURN_CCW' | 'HOP' | 'GO_HOME' | 'RANDOM_MOVE' | 'GO_TO'
  // Вид
  | 'SAY' | 'GROW' | 'SHRINK' | 'RESET_SIZE' | 'HIDE' | 'SHOW' | 'NEXT_FRAME'
  // Звук
  | 'PLAY_SOUND' | 'PLAY_RECORDING'
  // Управление
  | 'WAIT' | 'WAIT_TAP' | 'SPEED' | 'REPEAT' | 'STOP'
  // Конец
  | 'END' | 'FOREVER' | 'GO_SCENE';

export interface Block {
  /** Внутренний идентификатор для подсветки и перетаскивания. В файле необязателен. */
  id: string;
  type: BlockType;
  value?: number | string;
  children?: Block[];
}

export interface Script {
  id: string;
  /** Положение в рабочей области, px */
  x: number;
  y: number;
  blocks: Block[];
}

export type ImageRef =
  | { type: 'library'; id: string }
  | { type: 'custom'; data: string; w?: number; h?: number };

export type BackgroundRef = ImageRef | { type: 'none' };

export interface SoundRecording {
  id: string;
  name: string;
  /** data:audio/...;base64 */
  data: string;
  duration: number;
}

export interface StartState {
  x: number;
  y: number;
  angle: number;
  scale: number;
  visible: boolean;
}

export interface Character {
  id: string;
  name: string;
  /** Основной рисунок — он же первый кадр */
  image: ImageRef;
  /** Дополнительные кадры анимации (блок «Следующий кадр»). Необязательное поле: старые файлы открываются. */
  frames?: ImageRef[];
  start: StartState;
  sounds: SoundRecording[];
  scripts: Script[];
}

export type TextSize = 'small' | 'medium' | 'large';

export interface StageText {
  id: string;
  text: string;
  x: number;
  y: number;
  size: TextSize;
  color: string;
}

export interface Scene {
  id: string;
  background: BackgroundRef;
  texts: StageText[];
  characters: Character[];
}

export interface Project {
  format: typeof FORMAT_ID;
  version: number;
  title: string;
  activeSceneId: string;
  scenes: Scene[];
}

/** Все кадры персонажа по порядку */
export function allFrames(c: { image: ImageRef; frames?: ImageRef[] }): ImageRef[] {
  return [c.image, ...(c.frames ?? [])];
}

export const TEXT_COLORS = ['#000000', '#ffffff', '#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];
export const MESSAGE_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'];

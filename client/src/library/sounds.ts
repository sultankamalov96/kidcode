import type { SoundItem } from './types';

// Синтезированы скриптом tools/gen_sounds.py (свой контент, CC0)
const S: Array<[string, string, string, string]> = [
  ['pop', 'Поп', 'Хлоп-пузырь', 'Pop'],
  ['clap', 'Чапкылдоо', 'Хлопок', 'Clap'],
  ['bell', 'Коңгуроо', 'Звонок', 'Bell'],
  ['jump', 'Секирүү', 'Прыжок', 'Jump'],
  ['boing', 'Боинг', 'Пружинка', 'Boing'],
  ['drum', 'Добулбас', 'Барабан', 'Drum'],
  ['whistle', 'Ышкырык', 'Свисток', 'Whistle'],
  ['laser', 'Лазер', 'Лазер', 'Laser'],
  ['splash', 'Шалп', 'Всплеск', 'Splash'],
  ['meow', 'Мыяу', 'Мяу', 'Meow'],
  ['woof', 'Ав-ав', 'Гав', 'Woof'],
  ['moo', 'Мөө', 'Му', 'Moo'],
  ['chirp', 'Чырылдоо', 'Чик-чирик', 'Chirp'],
  ['horse', 'Кишенөө', 'Ржание', 'Neigh'],
  ['komuz', 'Комуз обону', 'Мелодия комуза', 'Komuz tune'],
  ['win', 'Жеңиш', 'Победа', 'Victory'],
  ['note_do', 'До', 'До', 'Do'],
  ['note_re', 'Ре', 'Ре', 'Re'],
  ['note_mi', 'Ми', 'Ми', 'Mi'],
  ['note_fa', 'Фа', 'Фа', 'Fa'],
  ['note_sol', 'Соль', 'Соль', 'Sol'],
  ['note_la', 'Ля', 'Ля', 'La'],
];

export const SOUNDS: SoundItem[] = S.map(([id, ky, ru, en]) => ({
  id,
  names: { ky, ru, en },
  url: `${import.meta.env.BASE_URL}sounds/${id}.mp3`,
}));

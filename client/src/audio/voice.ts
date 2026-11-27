// Озвучка названий блоков для детей, которые ещё плохо читают.
// 1) Запись диктора: /voice/<язык>/<ключ>.mp3 (кладётся заказчиком, см. docs/VOICE.md),
//    если она перечислена в /voice/index.json — так нет лишних запросов за отсутствующими файлами.
// 2) Иначе — синтезатор речи браузера (Web Speech API).
// Для кыргызского у браузеров обычно нет голоса: тогда текст читает русский голос (кириллица).
import { playDataUrl } from './index';
import { translate } from '../i18n';

const missing = new Set<string>();
const files = new Map<string, Promise<string | null>>();
let index: Promise<Set<string>> | null = null;

/** Список записей диктора: { "ky": ["block.HOP", …], … }. Загружается один раз. */
function available(): Promise<Set<string>> {
  if (!index) {
    index = (async () => {
      try {
        const res = await fetch('/voice/index.json');
        if (!res.ok || !(res.headers.get('content-type') ?? '').includes('json')) return new Set<string>();
        const data = (await res.json()) as Record<string, string[]>;
        return new Set(Object.entries(data).flatMap(([lang, keys]) => (Array.isArray(keys) ? keys.map((k) => `${lang}/${k}`) : [])));
      } catch {
        return new Set<string>();
      }
    })();
  }
  return index;
}

async function recordedUrl(lang: string, key: string): Promise<string | null> {
  const id = `${lang}/${key}`;
  if (missing.has(id) || !(await available()).has(id)) return null;
  let p = files.get(id);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(`/voice/${lang}/${key}.mp3`);
        // Dev-сервер на неизвестный путь отдаёт index.html — проверяем тип
        if (!res.ok || !(res.headers.get('content-type') ?? '').includes('audio')) return null;
        const blob = await res.blob();
        return await new Promise<string>((ok) => {
          const r = new FileReader();
          r.onload = () => ok(String(r.result));
          r.readAsDataURL(blob);
        });
      } catch {
        return null;
      }
    })();
    files.set(id, p);
  }
  const url = await p;
  if (!url) missing.add(id);
  return url;
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const by = (l: string) => voices.find((v) => v.lang.toLowerCase().startsWith(l));
  return by(lang) ?? (lang === 'ky' ? by('ru') : null) ?? null;
}

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Произнести строку словаря key на языке lang */
export async function speakKey(key: string, lang: string): Promise<void> {
  const text = translate(lang, key);
  const rec = await recordedUrl(lang, key);
  if (rec) {
    playDataUrl('voice:' + lang + key, rec);
    return;
  }
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice(lang);
  if (v) {
    u.voice = v;
    u.lang = v.lang;
  } else u.lang = lang;
  u.rate = 0.9;
  synth.speak(u);
}

/** Заранее загрузить список записей — вызывается при старте редактора */
export function preloadVoiceIndex() {
  void available();
}

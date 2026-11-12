// Воспроизведение через Web Audio API. Реализует AudioPort интерпретатора.
import type { AudioPort, SoundHandle } from '../interpreter';
import { getSound } from '../library';

let ctx: AudioContext | null = null;
/** Общий микшер: всё, что звучит, идёт через него — так звук попадает и в колонки, и в запись видео */
let master: GainNode | null = null;
let recordDest: MediaStreamAudioDestinationNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const playing = new Set<AudioBufferSourceNode>();

function context(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  return ctx;
}

/** Вызывается по первому касанию: iOS не играет звук без жеста пользователя */
export function unlockAudio() {
  const c = context();
  if (c && c.state === 'suspended') void c.resume();
}

async function decode(key: string, load: () => Promise<ArrayBuffer>): Promise<AudioBuffer | null> {
  let p = buffers.get(key);
  if (!p) {
    p = (async () => {
      const c = context();
      if (!c) return null;
      try {
        const data = await load();
        return await c.decodeAudioData(data);
      } catch {
        return null;
      }
    })();
    buffers.set(key, p);
  }
  return p;
}

function dataUrlToBuffer(url: string): ArrayBuffer {
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr.buffer;
}

function playBuffer(getBuf: Promise<AudioBuffer | null>): SoundHandle {
  let done = false;
  let src: AudioBufferSourceNode | null = null;
  let cancelled = false;
  void getBuf.then((buf) => {
    const c = context();
    if (cancelled || !buf || !c) {
      done = true;
      return;
    }
    src = c.createBufferSource();
    src.buffer = buf;
    src.connect(master ?? c.destination);
    src.onended = () => {
      done = true;
      if (src) playing.delete(src);
    };
    playing.add(src);
    src.start();
  });
  return {
    isDone: () => done,
    stop: () => {
      cancelled = true;
      done = true;
      try { src?.stop(); } catch { /* */ }
    },
  };
}

export function playLibrarySound(id: string): SoundHandle | null {
  const item = getSound(id);
  if (!item) return null;
  unlockAudio();
  return playBuffer(decode('lib:' + id, () => fetch(item.url).then((r) => r.arrayBuffer())));
}

export function playDataUrl(key: string, dataUrl: string): SoundHandle | null {
  unlockAudio();
  return playBuffer(decode(key + ':' + dataUrl.length, async () => dataUrlToBuffer(dataUrl)));
}

export function stopAllSounds() {
  for (const s of playing) {
    try { s.stop(); } catch { /* */ }
  }
  playing.clear();
}

export const audioPort: AudioPort = {
  playLibrary: playLibrarySound,
  playRecording: (charId, recId, data) => playDataUrl(`rec:${charId}:${recId}`, data),
  stopAll: stopAllSounds,
};

/** Звуковая дорожка для записи видео */
export function audioStream(): MediaStream | null {
  const c = context();
  if (!c || !master || typeof c.createMediaStreamDestination !== 'function') return null;
  if (!recordDest) {
    recordDest = c.createMediaStreamDestination();
    master.connect(recordDest);
  }
  return recordDest.stream;
}

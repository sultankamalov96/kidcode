// Запись сцены в видеофайл: canvas.captureStream + звук из микшера + MediaRecorder.
import { create } from 'zustand';
import { interp } from './runtime';
import { drawScene, preloadScenes } from './canvasRender';
import { activeScene, useProject } from '../store/project';
import { audioStream, unlockAudio } from '../audio';

export const MAX_VIDEO_SEC = 60;
const WIDTH = 960;
const HEIGHT = 720;

interface VideoState {
  recording: boolean;
  seconds: number;
}
export const useVideo = create<VideoState>(() => ({ recording: false, seconds: 0 }));

export function canRecordVideo(): boolean {
  return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
}

function pickMime(): { mime: string; ext: string } {
  const list = [
    // MP4 удобнее отправлять в мессенджерах, но поддерживается не везде
    ['video/mp4;codecs=avc1,mp4a', 'mp4'], ['video/mp4', 'mp4'],
    ['video/webm;codecs=vp9,opus', 'webm'], ['video/webm;codecs=vp8,opus', 'webm'], ['video/webm', 'webm'],
  ];
  for (const [mime, ext] of list) if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  return { mime: '', ext: 'webm' };
}

let rec: MediaRecorder | null = null;
let raf = 0;
let timer: ReturnType<typeof setInterval> | undefined;

export async function startVideo(onDone: (file: { blob: Blob; name: string }) => void): Promise<void> {
  if (rec) return;
  unlockAudio();
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext('2d')!;
  await preloadScenes(useProject.getState().project.scenes);

  const draw = () => {
    drawScene(g, activeScene(useProject.getState().project), interp.sprites, WIDTH);
    raf = requestAnimationFrame(draw);
  };
  draw();

  const stream = canvas.captureStream(30);
  const audio = audioStream();
  audio?.getAudioTracks().forEach((t) => stream.addTrack(t));
  const { mime, ext } = pickMime();
  const chunks: Blob[] = [];
  rec = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 3_000_000 }) : new MediaRecorder(stream);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    cancelAnimationFrame(raf);
    clearInterval(timer);
    stream.getVideoTracks().forEach((t) => t.stop());
    const title = (useProject.getState().project.title || 'kidcode').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 40);
    onDone({ blob: new Blob(chunks, { type: rec?.mimeType || mime || 'video/webm' }), name: `${title}.${ext}` });
    rec = null;
    useVideo.setState({ recording: false, seconds: 0 });
  };
  rec.start(500);
  const t0 = Date.now();
  useVideo.setState({ recording: true, seconds: 0 });
  timer = setInterval(() => {
    const s = Math.floor((Date.now() - t0) / 1000);
    useVideo.setState({ seconds: s });
    if (s >= MAX_VIDEO_SEC) stopVideo();
  }, 250);
  // Запись начинается вместе со стартом сцены
  interp.greenFlag();
}

export function stopVideo() {
  if (rec && rec.state !== 'inactive') rec.stop();
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

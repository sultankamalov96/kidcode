import type { Project } from '../model/types';
import { FILE_EXTENSION, MAX_FILE_BYTES } from '../model/types';
import { parseProjectFile, ProjectError } from '../model/validate';

export function serializeProject(p: Project): string {
  // id блоков не нужны в файле, но и не мешают: оставляем, чтобы подсветка и отмена были стабильны
  return JSON.stringify(p);
}

export function downloadProject(p: Project): void {
  const text = serializeProject(p);
  if (new Blob([text]).size > MAX_FILE_BYTES) throw new ProjectError('error.fileTooBig');
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const safe = (p.title || 'project').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 40);
  a.download = safe + FILE_EXTENSION;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export async function readProjectFile(file: File): Promise<Project> {
  if (file.size > MAX_FILE_BYTES) throw new ProjectError('error.fileTooBig');
  const text = await file.text();
  return parseProjectFile(text);
}

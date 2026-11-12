import type { Project } from '../model/types';
import { validateProject } from '../model/validate';
import { api, getToken, setToken } from './api';

const NICK_KEY = 'kidcode.nickname';

export interface CloudProjectInfo {
  id: number;
  title: string;
  thumbnail: string | null;
  updated_at: string;
  share_token: string | null;
}

/** Режим открытия ссылки: копия проекта или задание «Повтори» */
export type ShareMode = 'copy' | 'repeat';

export function shareUrl(token: string, mode: ShareMode): string {
  return `${location.origin}/?share=${token}${mode === 'repeat' ? '&mode=repeat' : ''}`;
}

export const cloud = {
  nickname(): string | null {
    try { return localStorage.getItem(NICK_KEY); } catch { return null; }
  },
  isLoggedIn(): boolean {
    return !!getToken();
  },
  async register(nickname: string, pin: string) {
    const r = await api.post<{ token: string; nickname: string }>('/api/accounts', { nickname, pin }, { auth: false });
    this.remember(r);
  },
  async login(nickname: string, pin: string) {
    const r = await api.post<{ token: string; nickname: string }>('/api/login', { nickname, pin }, { auth: false });
    this.remember(r);
  },
  remember(r: { token: string; nickname: string }) {
    setToken(r.token);
    try { localStorage.setItem(NICK_KEY, r.nickname); } catch { /* */ }
  },
  async logout() {
    try { await api.post('/api/logout'); } catch { /* всё равно забываем токен */ }
    setToken(null);
  },
  list: () => api.get<{ projects: CloudProjectInfo[] }>('/api/projects').then((r) => r.projects),
  async open(id: number): Promise<Project> {
    const r = await api.get<{ id: number; title: string; data: unknown }>(`/api/projects/${id}`);
    return validateProject(r.data);
  },
  create: (p: Project, thumbnail: string | null) =>
    api.post<{ id: number }>('/api/projects', { title: p.title, data: p, thumbnail }),
  save: (id: number, p: Project, thumbnail: string | null) =>
    api.put<{ ok: true }>(`/api/projects/${id}`, { title: p.title, data: p, thumbnail }),
  rename: (id: number, title: string) => api.put<{ ok: true }>(`/api/projects/${id}`, { title }),
  remove: (id: number) => api.del<{ ok: true }>(`/api/projects/${id}`),
  share: (id: number) => api.post<{ token: string }>(`/api/projects/${id}/share`).then((r) => r.token),
  unshare: (id: number) => api.del<{ ok: true }>(`/api/projects/${id}/share`),
  async openShared(token: string): Promise<Project> {
    const r = await api.get<{ title: string; data: unknown }>(`/api/shared/${encodeURIComponent(token)}`, { auth: false });
    return validateProject(r.data);
  },
};

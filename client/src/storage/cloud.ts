import type { Project } from '../model/types';
import { validateProject } from '../model/validate';
import { api, getToken, setToken } from './api';

const NICK_KEY = 'kidcode.nickname';

export interface CloudProjectInfo {
  id: number;
  title: string;
  thumbnail: string | null;
  updated_at: string;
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
};

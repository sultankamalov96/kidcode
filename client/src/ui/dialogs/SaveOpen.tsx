import { useEffect, useRef, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { NumberPad } from './NumberPad';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';
import { useProject } from '../../store/project';
import { setTitle } from '../../store/actions';
import { downloadProject, readProjectFile } from '../../storage/file';
import { cloud, type CloudProjectInfo } from '../../storage/cloud';
import { ApiError } from '../../storage/api';
import { ProjectError } from '../../model/validate';
import { sceneThumbnail } from '../../storage/thumbnail';
import { endRepeat } from '../../app/repeat';
import { HAS_SERVER } from '../../app/features';

function errKey(e: unknown): string {
  if (e instanceof ApiError || e instanceof ProjectError) return e.key;
  return 'error.unknown';
}

async function saveToCloud(): Promise<void> {
  const st = useProject.getState();
  const p = st.project;
  const thumb = await sceneThumbnail(p.scenes[0]);
  if (st.cloudId) {
    try {
      await cloud.save(st.cloudId, p, thumb);
      st.markSaved();
      return;
    } catch (e) {
      // Проект удалили в другом месте — сохраняем как новый
      if (!(e instanceof ApiError && e.status === 404)) throw e;
    }
  }
  const r = await cloud.create(p, thumb);
  st.markSaved(r.id);
}

export function SaveDialog() {
  const t = useT();
  const ui = useUi();
  const title = useProject((s) => s.project.title);
  const [name, setName] = useState(title);
  const [busy, setBusy] = useState(false);
  const commitTitle = () => name.trim() !== title && setTitle(name.trim() || t('project.untitled'));

  return (
    <Modal title={t('top.save')} onClose={ui.close}>
      <label className="field">
        <span>{t('project.title')}</span>
        <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} onBlur={commitTitle} placeholder={t('project.untitled')} />
      </label>
      <div className="big-choices col">
        <button
          className="choice wide"
          onClick={() => {
            commitTitle();
            try {
              downloadProject(useProject.getState().project);
              useProject.getState().markSaved();
              ui.showToast('toast.savedFile');
              ui.close();
            } catch (e) {
              ui.showToast(errKey(e), 'error');
            }
          }}
        >
          <Icon name="computer" size={40} />
          <span>{t('save.toComputer')}</span>
        </button>
        {HAS_SERVER && <button
          className="choice wide"
          disabled={busy}
          onClick={async () => {
            commitTitle();
            if (!cloud.isLoggedIn()) {
              ui.open('cloudAuth', { then: 'save' });
              return;
            }
            setBusy(true);
            try {
              await saveToCloud();
              ui.showToast('toast.savedCloud');
              ui.close();
            } catch (e) {
              if (e instanceof ApiError && e.status === 401) ui.open('cloudAuth', { then: 'save' });
              else ui.showToast(errKey(e), 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          <Icon name="cloud" size={40} />
          <span>{t('save.toCloud')}</span>
          {cloud.isLoggedIn() && <small>{cloud.nickname()}</small>}
        </button>}
      </div>
    </Modal>
  );
}

export function OpenDialog() {
  const t = useT();
  const ui = useUi();
  const fileRef = useRef<HTMLInputElement>(null);
  const dirty = useProject((s) => s.dirty);
  const guard = (fn: () => void) => (dirty ? ui.ask({ text: t('confirm.discard'), icon: 'open', onYes: fn }) : fn());
  return (
    <Modal title={t('top.open')} onClose={ui.close}>
      <div className="big-choices col">
        <button className="choice wide" onClick={() => guard(() => fileRef.current?.click())}>
          <Icon name="computer" size={40} />
          <span>{t('open.fromComputer')}</span>
        </button>
        {HAS_SERVER && (
          <button className="choice wide" onClick={() => ui.open(cloud.isLoggedIn() ? 'cloudProjects' : 'cloudAuth', { then: 'list' })}>
            <Icon name="cloud" size={40} />
            <span>{t('open.fromCloud')}</span>
          </button>
        )}
        <button className="choice wide" onClick={() => guard(() => ui.open('templates'))}>
          <Icon name="plus" size={40} />
          <span>{t('open.new')}</span>
        </button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept=".kidcode,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const p = await readProjectFile(f);
            endRepeat();
            useProject.getState().load(p);
            ui.showToast('toast.opened');
            ui.close();
          } catch (err) {
            // Файл с ошибкой не ломает редактор: текущий проект остаётся
            ui.showToast(errKey(err), 'error');
          }
        }}
      />
    </Modal>
  );
}

export function CloudAuth() {
  const t = useT();
  const ui = useUi();
  const then = (ui.modalArg as { then?: 'save' | 'list' } | null)?.then ?? 'list';
  const [mode, setMode] = useState<'login' | 'register'>(cloud.nickname() ? 'login' : 'register');
  const [nick, setNick] = useState(cloud.nickname() ?? '');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [suggest, setSuggest] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nickOk = /^[\p{L}\p{N}_-]{3,20}$/u.test(nick.trim());

  const submit = async () => {
    if (!nickOk || pin.length !== 6 || busy) return;
    setBusy(true);
    setErr(null);
    setSuggest(null);
    try {
      if (mode === 'register') await cloud.register(nick.trim(), pin);
      else await cloud.login(nick.trim(), pin);
      if (then === 'save') {
        await saveToCloud();
        ui.showToast('toast.savedCloud');
        ui.close();
      } else ui.open('cloudProjects');
    } catch (e) {
      const k = errKey(e);
      setErr(k);
      if (e instanceof ApiError && typeof e.data?.suggestion === 'string') setSuggest(e.data.suggestion);
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t('cloud.title')} onClose={ui.close}>
      <div className="tabs">
        <button className={'tab' + (mode === 'register' ? ' on' : '')} onClick={() => { setMode('register'); setErr(null); }}>{t('cloud.register')}</button>
        <button className={'tab' + (mode === 'login' ? ' on' : '')} onClick={() => { setMode('login'); setErr(null); }}>{t('cloud.login')}</button>
      </div>
      <div className="auth">
        <div>
          <label className="field">
            <span>{t('cloud.nickname')}</span>
            <input value={nick} maxLength={20} onChange={(e) => setNick(e.target.value)} autoComplete="username" spellCheck={false} />
          </label>
          <p className="muted small">{t('cloud.nickHint')}</p>
          {suggest && (
            <button className="chip on" onClick={() => { setNick(suggest); setErr(null); setSuggest(null); }}>
              {t('cloud.trySuggestion', { nick: suggest })}
            </button>
          )}
          {mode === 'register' && <p className="warn">{t('cloud.forgetWarning')}</p>}
          {err && <p className="error">{t(err)}</p>}
        </div>
        <div>
          <span className="field-label">{t('cloud.pin')}</span>
          <NumberPad value={pin} onChange={setPin} maxLen={6} secret onDone={submit} />
        </div>
      </div>
      <div className="row end">
        <button className="btn primary big" disabled={!nickOk || pin.length !== 6 || busy} onClick={submit}>
          <Icon name="check" /> {mode === 'register' ? t('cloud.register') : t('cloud.login')}
        </button>
      </div>
    </Modal>
  );
}

export function CloudProjects() {
  const t = useT();
  const ui = useUi();
  const [list, setList] = useState<CloudProjectInfo[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: number; title: string } | null>(null);
  const dirty = useProject((s) => s.dirty);

  const reload = () => cloud.list().then(setList).catch((e) => {
    if (e instanceof ApiError && e.status === 401) ui.open('cloudAuth', { then: 'list' });
    else setErr(errKey(e));
  });
  useEffect(() => { void reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const open = async (id: number) => {
    try {
      const p = await cloud.open(id);
      endRepeat();
      useProject.getState().load(p, { cloudId: id });
      ui.showToast('toast.opened');
      ui.close();
    } catch (e) {
      ui.showToast(errKey(e), 'error');
    }
  };

  return (
    <Modal title={t('cloud.myProjects', { nick: cloud.nickname() ?? '' })} onClose={ui.close} wide>
      {err && <p className="error">{t(err)}</p>}
      {!list && !err && <p className="muted">{t('common.loading')}</p>}
      {list && list.length === 0 && <p className="muted">{t('cloud.empty')}</p>}
      <div className="cloud-grid">
        {list?.map((p) => (
          <div key={p.id} className="cloud-card">
            <button className="cloud-open" onClick={() => (dirty ? ui.ask({ text: t('confirm.discard'), icon: 'open', onYes: () => open(p.id) }) : open(p.id))}>
              {p.thumbnail ? <img src={p.thumbnail} alt="" /> : <div className="thumb-empty" />}
            </button>
            {renaming?.id === p.id ? (
              <input
                autoFocus
                value={renaming.title}
                maxLength={60}
                onChange={(e) => setRenaming({ ...renaming, title: e.target.value })}
                onBlur={async () => {
                  try { await cloud.rename(p.id, renaming.title.trim() || t('project.untitled')); } catch (e) { ui.showToast(errKey(e), 'error'); }
                  setRenaming(null);
                  void reload();
                }}
                onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              />
            ) : (
              <div className="cloud-title">{p.title || t('project.untitled')}</div>
            )}
            <div className="cloud-date">{new Date(p.updated_at.replace(' ', 'T') + 'Z').toLocaleDateString()}</div>
            <div className="row">
              <button className="mini" title={t('common.rename')} aria-label={t('common.rename')} onClick={() => setRenaming({ id: p.id, title: p.title })}><Icon name="edit" size={18} /></button>
              <button className={'mini' + (p.share_token ? ' shared' : '')} title={t('share.button')} aria-label={t('share.button')} onClick={() => ui.open('share', { id: p.id, title: p.title, token: p.share_token })}><Icon name="qr" size={18} /></button>
              <button
                className="mini danger"
                title={t('common.delete')}
                aria-label={t('common.delete')}
                onClick={() => ui.ask({
                  text: t('confirm.deleteCloud', { title: p.title }),
                  icon: 'trash',
                  onYes: async () => {
                    try { await cloud.remove(p.id); } catch (e) { ui.showToast(errKey(e), 'error'); }
                    if (useProject.getState().cloudId === p.id) useProject.getState().markSaved(null);
                    void reload();
                  },
                })}
              ><Icon name="trash" size={18} /></button>
            </div>
          </div>
        ))}
      </div>
      <div className="row end">
        <button className="btn" onClick={async () => { await cloud.logout(); ui.close(); }}><Icon name="logout" /> {t('cloud.logout')}</button>
      </div>
    </Modal>
  );
}

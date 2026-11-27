import { useEffect, useState } from 'react';
import { TopBar } from '../ui/TopBar';
import { CharacterPanel } from '../ui/CharacterPanel';
import { ScenePanel } from '../ui/ScenePanel';
import { Stage } from '../stage/Stage';
import { Palette } from '../workspace/Palette';
import { DragLayer, Workspace } from '../workspace/Workspace';
import { useUi } from '../store/ui';
import { useProject } from '../store/project';
import { useT } from '../i18n';
import { Icon, FlagIcon } from '../ui/Icon';
import { greenFlag, startRuntime, stopAll } from '../stage/runtime';
import { loadLibrary } from '../library';
import { INITIAL_SHARE, findRestorable, installSession, newProject } from './session';
import { cloud } from '../storage/cloud';
import { ApiError } from '../storage/api';
import { startRepeat, useRepeat } from './repeat';
import { HAS_SERVER } from './features';
import { t as tr } from '../i18n';
import { CharacterGallery, BackgroundGallery } from '../ui/dialogs/Galleries';
import { EditCharacter } from '../ui/dialogs/EditCharacter';
import { TextDialog } from '../ui/dialogs/TextDialog';
import { ParamEditor } from '../ui/dialogs/ParamEditor';
import { Recorder } from '../ui/dialogs/Recorder';
import { Confirm, Toast } from '../ui/dialogs/Confirm';
import { CloudAuth, CloudProjects, OpenDialog, SaveDialog } from '../ui/dialogs/SaveOpen';
import { Restore } from '../ui/dialogs/Restore';
import { Videos } from '../ui/dialogs/Videos';
import { Feedback } from '../ui/dialogs/Feedback';
import { Templates } from '../ui/dialogs/Templates';
import { Share } from '../ui/dialogs/Share';
import { PaintEditor } from '../paint/PaintEditor';
import { Footer } from '../ui/Footer';
import { Celebration } from '../ui/Celebration';
import { SamplePlayer } from '../ui/SamplePlayer';
import { unlockAudio } from '../audio';
import { api } from '../storage/api';
import { preloadVoiceIndex } from '../audio/voice';

function Modals() {
  const modal = useUi((s) => s.modal);
  const paint = useUi((s) => s.paint);
  return (
    <>
      {modal === 'addCharacter' && <CharacterGallery />}
      {modal === 'background' && <BackgroundGallery />}
      {modal === 'editCharacter' && <EditCharacter />}
      {modal === 'text' && <TextDialog />}
      {modal === 'param' && <ParamEditor />}
      {modal === 'recorder' && <Recorder />}
      {modal === 'save' && <SaveDialog />}
      {modal === 'open' && <OpenDialog />}
      {modal === 'cloudAuth' && <CloudAuth />}
      {modal === 'cloudProjects' && <CloudProjects />}
      {modal === 'restore' && <Restore />}
      {modal === 'videos' && <Videos />}
      {modal === 'feedback' && <Feedback />}
      {modal === 'templates' && <Templates />}
      {modal === 'share' && <Share />}
      <SamplePlayer />
      {paint && <PaintEditor target={paint} />}
      <Confirm />
      <Toast />
    </>
  );
}

function Presentation() {
  const t = useT();
  const setPresentation = useUi((s) => s.setPresentation);
  useEffect(() => {
    const onFs = () => !document.fullscreenElement && setPresentation(false);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, [setPresentation]);
  return (
    <div className="presentation">
      <div className="pres-bar">
        <button className="run-btn flag" onClick={() => { unlockAudio(); greenFlag(); }} aria-label={t('top.flag')} title={t('top.flag')}><FlagIcon size={40} /></button>
        <button className="run-btn stop" onClick={stopAll} aria-label={t('top.stop')} title={t('top.stop')}><Icon name="stop" filled size={32} /></button>
        <button
          className="run-btn exit"
          onClick={() => {
            setPresentation(false);
            if (document.fullscreenElement) void document.exitFullscreen();
          }}
          aria-label={t('top.exitFullscreen')}
          title={t('top.exitFullscreen')}
        >
          <Icon name="exitFullscreen" size={32} />
        </button>
      </div>
      <Stage presentation />
    </div>
  );
}

function useShortcuts() {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (useUi.getState().modal || useUi.getState().paint) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) useProject.getState().redo();
        else useProject.getState().undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        useProject.getState().redo();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
}

export function Editor() {
  const t = useT();
  const [ready, setReady] = useState(false);
  const presentation = useUi((s) => s.presentation);
  useShortcuts();

  useEffect(() => {
    let alive = true;
    (async () => {
      await loadLibrary();
      const rec = await findRestorable();
      if (!alive) return;
      const ui = useUi.getState();
      const share = HAS_SERVER ? INITIAL_SHARE : null;
      if (share) {
        // Ссылка учителя (QR-код): копия проекта или задание «Повтори»
        const openShared = async () => {
          try {
            const p = await cloud.openShared(share.token);
            useProject.getState().load(share.mode === 'repeat' ? startRepeat(p) : p);
            ui.showToast(share.mode === 'repeat' ? 'toast.repeatOpened' : 'toast.sharedOpened');
          } catch (e) {
            ui.showToast(e instanceof ApiError ? e.key : 'error.unknown', 'error');
          }
        };
        if (rec?.dirty) {
          // Сначала возвращаем несохранённую работу ребёнка и спрашиваем
          useProject.getState().load(rec.project, { dirty: true });
          if (rec.sample) useRepeat.setState({ sample: rec.sample });
          ui.ask({ text: tr('confirm.openShared'), icon: 'open', onYes: () => void openShared() });
        } else {
          newProject();
          await openShared();
        }
      } else if (rec) {
        newProject();
        ui.open('restore', rec);
      } else newProject();
      installSession();
      startRuntime();
      preloadVoiceIndex();
      // Обезличенный счётчик посещений; без сервера просто молчим
      if (HAS_SERVER) void api.post('/api/visit', {}, { auth: false, timeoutMs: 4000 }).catch(() => {});
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  if (!ready) return <div className="loading">{t('common.loading')}</div>;

  return (
    <>
      <div className="app" onPointerDown={unlockAudio}>
        {presentation ? (
          <Presentation />
        ) : (
          <>
            <TopBar />
            <main className="editor">
              <CharacterPanel />
              <section className="stage-area" aria-label={t('stage.title')}><Stage /></section>
              <ScenePanel />
            </main>
            <section className="code" aria-label={t('workspace.title')}>
              <Palette />
              <Workspace />
            </section>
            <Footer />
          </>
        )}
        <DragLayer />
        <Celebration />
        <Modals />
      </div>
      <MobileStub />
    </>
  );
}

/** На экранах уже 768 px — просьба открыть на компьютере или планшете */
function MobileStub() {
  const t = useT();
  return (
    <div className="mobile-stub">
      <svg width="140" height="120" viewBox="0 0 140 120" aria-hidden="true">
        <rect x="10" y="10" width="120" height="80" rx="8" fill="#4f9dff" />
        <rect x="18" y="18" width="104" height="64" rx="4" fill="#fff" />
        <rect x="50" y="96" width="40" height="8" rx="4" fill="#4f9dff" />
        <circle cx="70" cy="50" r="16" fill="#ffd23f" />
      </svg>
      <h1>{t('mobile.title')}</h1>
      <p>{t('mobile.text')}</p>
    </div>
  );
}

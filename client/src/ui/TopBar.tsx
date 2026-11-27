import { useT, useLang, LANGS } from '../i18n';
import { useUi } from '../store/ui';
import { greenFlag, stopAll, interp } from '../stage/runtime';
import { Icon, FlagIcon } from './Icon';
import { useProject } from '../store/project';
import { unlockAudio } from '../audio';
import { Logo } from './Logo';
import { maybeCelebrate } from './Celebration';
import { SampleButton } from './SamplePlayer';
import { HAS_SERVER } from '../app/features';
import { canRecordVideo, downloadBlob, startVideo, stopVideo, useVideo, MAX_VIDEO_SEC } from '../stage/videoRecorder';

export function TopBar() {
  const t = useT();
  const ui = useUi();
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const hasChars = useProject((s) => s.project.scenes.some((sc) => sc.characters.length > 0));
  const video = useVideo();
  const toggleVideo = () => {
    if (video.recording) stopVideo();
    else void startVideo(({ blob, name }) => { downloadBlob(blob, name); ui.showToast('toast.videoSaved'); });
  };

  const btn = (icon: string, key: string, onClick: () => void, extra = '') => (
    <button className={'tb-btn ' + extra} onClick={onClick} title={t(key)} aria-label={t(key)}>
      <Icon name={icon} />
      <span className="tb-label">{t(key)}</span>
    </button>
  );

  return (
    <header className="topbar">
      <Logo />
      <div className="tb-group run">
        <button
          className={'run-btn flag' + (ui.running ? ' on' : '')}
          onClick={() => { unlockAudio(); greenFlag(); maybeCelebrate(); }}
          title={t('top.flag')}
          aria-label={t('top.flag')}
          disabled={!hasChars}
        >
          <FlagIcon />
        </button>
        <button className="run-btn stop" onClick={stopAll} title={t('top.stop')} aria-label={t('top.stop')}>
          <Icon name="stop" filled />
        </button>
        {canRecordVideo() && (
          <button
            className={'run-btn rec' + (video.recording ? ' on' : '')}
            onClick={toggleVideo}
            disabled={!hasChars}
            title={video.recording ? t('video.stop') : t('video.start', { n: MAX_VIDEO_SEC })}
            aria-label={video.recording ? t('video.stop') : t('video.start', { n: MAX_VIDEO_SEC })}
          >
            <span className="rec-dot" />
            {video.recording && <span className="rec-time">{Math.floor(video.seconds / 60)}:{String(video.seconds % 60).padStart(2, '0')}</span>}
          </button>
        )}
      </div>
      <div className="tb-group">
        {btn('text', 'top.text', () => ui.open('text', null))}
        {btn('grid', 'top.grid', ui.toggleGrid, ui.showGrid ? 'on' : '')}
        {btn('reset', 'top.reset', () => interp.resetAll())}
        {btn('image', 'top.background', () => ui.open('background'))}
        {btn('fullscreen', 'top.fullscreen', () => {
          ui.setPresentation(true);
          document.documentElement.requestFullscreen?.().catch(() => {});
        })}
      </div>
      <SampleButton />
      <div className="tb-group">
        {btn('save', 'top.save', () => ui.open('save'))}
        {btn('open', 'top.open', () => ui.open('open'))}
      </div>
      <div className="tb-group right">
        {HAS_SERVER && btn('video', 'top.videos', () => ui.open('videos'))}
        <a className="tb-btn" href="/help" target="_blank" rel="noopener" title={t('top.help')} aria-label={t('top.help')}>
          <Icon name="help" />
          <span className="tb-label">{t('top.help')}</span>
        </a>
        {HAS_SERVER && btn('mail', 'top.feedback', () => ui.open('feedback'))}
        <label className="lang" title={t('top.language')}>
          <Icon name="globe" />
          <select value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('top.language')}>
            {LANGS.map((l) => (
              <option key={l.code} value={l.code}>{l.name}</option>
            ))}
          </select>
        </label>
      </div>
    </header>
  );
}

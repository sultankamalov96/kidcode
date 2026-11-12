import { useEffect, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useLang, useT, LANGS } from '../../i18n';
import { useUi } from '../../store/ui';
import { api } from '../../storage/api';

export interface Video {
  id: number;
  youtube_id: string;
  title_ky: string;
  title_ru: string;
  title_en: string;
  topic: string;
  lang: string;
  duration_sec: number;
}

export const TOPICS = ['first_steps', 'motion', 'looks', 'sound', 'events', 'projects'];

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Videos() {
  const t = useT();
  const ui = useUi();
  const lang = useLang((s) => s.lang);
  const [list, setList] = useState<Video[] | null>(null);
  const [err, setErr] = useState(false);
  const [topic, setTopic] = useState('all');
  const [vlang, setVlang] = useState(lang);
  const [playing, setPlaying] = useState<Video | null>(null);

  useEffect(() => {
    api.get<{ videos: Video[] }>('/api/videos').then((r) => setList(r.videos)).catch(() => setErr(true));
  }, []);

  const title = (v: Video) => (v as unknown as Record<string, string>)['title_' + lang] || v.title_ru || v.title_en;
  const shown = (list ?? []).filter((v) => (topic === 'all' || v.topic === topic) && (vlang === 'all' || v.lang === vlang));

  return (
    <Modal title={t('top.videos')} onClose={ui.close} wide>
      {playing ? (
        <div className="video-player">
          <button className="btn" onClick={() => setPlaying(null)}><Icon name="undo" /> {t('common.back')}</button>
          <div className="video-frame">
            {/* Только youtube-nocookie.com, без перехода на YouTube */}
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(playing.youtube_id)}?rel=0&modestbranding=1`}
              title={title(playing)}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <h3>{title(playing)}</h3>
        </div>
      ) : (
        <>
          <div className="chips">
            <button className={'chip' + (topic === 'all' ? ' on' : '')} onClick={() => setTopic('all')}>{t('libcat.all')}</button>
            {TOPICS.map((tp) => (
              <button key={tp} className={'chip' + (topic === tp ? ' on' : '')} onClick={() => setTopic(tp)}>{t('topic.' + tp)}</button>
            ))}
            <select className="chip-select" value={vlang} onChange={(e) => setVlang(e.target.value)} aria-label={t('top.language')}>
              <option value="all">{t('videos.allLangs')}</option>
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </div>
          {err && <p className="muted">{t('videos.offline')}</p>}
          {!list && !err && <p className="muted">{t('common.loading')}</p>}
          {list && shown.length === 0 && <p className="muted">{t('videos.empty')}</p>}
          <div className="video-grid">
            {shown.map((v) => (
              <button key={v.id} className="video-card" onClick={() => setPlaying(v)}>
                <img src={`https://i.ytimg.com/vi/${encodeURIComponent(v.youtube_id)}/mqdefault.jpg`} alt="" loading="lazy" />
                <span className="video-dur">{fmt(v.duration_sec)}</span>
                <span className="video-title">{title(v)}</span>
                <span className="video-meta">{t('topic.' + v.topic)} · {v.lang.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}

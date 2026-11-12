import { useMemo, useRef, useState } from 'react';
import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useLang, useT } from '../../i18n';
import { getBackgrounds, getCharacters, imageUrl, libName, libraryFrames, searchItems, type LibItem } from '../../library';
import { useUi } from '../../store/ui';
import { addCharacter, setBackground } from '../../store/actions';
import { ImageError, processImageFile } from '../../storage/images';
import { MAX_CHARACTERS } from '../../model/types';

const CHAR_CATS = ['all', 'animals', 'local', 'people', 'fantasy', 'transport', 'food', 'things'];

function useUpload(onDone: (img: { data: string; w: number; h: number }, name: string) => void, maxSide?: number) {
  const ui = useUi();
  const ref = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={ref}
      type="file"
      accept="image/png,image/jpeg,image/svg+xml,.svg"
      hidden
      onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        try {
          const img = await processImageFile(f, maxSide);
          onDone(img, f.name.replace(/\.[^.]+$/, '').slice(0, 40));
        } catch (err) {
          ui.showToast(err instanceof ImageError ? err.key : 'error.imageBroken', 'error');
        }
      }}
    />
  );
  return { input, pick: () => ref.current?.click() };
}

function Grid({ items, onPick, lang, wide }: { items: LibItem[]; onPick: (it: LibItem) => void; lang: string; wide?: boolean }) {
  return (
    <>
      {items.map((it) => (
        <button key={it.id} className={'gal-item' + (wide ? ' wide' : '')} onClick={() => onPick(it)} title={libName(it.names, lang)}>
          <img src={imageUrl({ type: 'library', id: it.id }) ?? ''} alt="" loading="lazy" draggable={false} />
          <span>{libName(it.names, lang)}</span>
          {it.frames && <span className="gal-badge" aria-hidden="true">▶</span>}
        </button>
      ))}
    </>
  );
}

export function CharacterGallery() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const ui = useUi();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const items = useMemo(() => {
    const all = getCharacters();
    return searchItems(cat === 'all' ? all : all.filter((i) => i.category === cat), q);
  }, [q, cat]);
  const add = (name: string, image: Parameters<typeof addCharacter>[1]) => {
    const frames = image.type === 'library' ? libraryFrames(image.id) : undefined;
    if (!addCharacter(name, image, frames)) ui.showToast('toast.maxCharacters', 'error', { n: MAX_CHARACTERS });
    ui.close();
  };
  const up = useUpload((img, name) => add(name || t('chars.myCharacter'), { type: 'custom', data: img.data, w: img.w, h: img.h }));

  return (
    <Modal title={t('chars.add')} onClose={ui.close} wide>
      <div className="gal-tools">
        <label className="search">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} aria-label={t('common.search')} />
        </label>
        <div className="chips">
          {CHAR_CATS.map((c) => (
            <button key={c} className={'chip' + (c === cat ? ' on' : '')} onClick={() => setCat(c)}>{t('libcat.' + c)}</button>
          ))}
        </div>
      </div>
      <div className="gallery">
        <button className="gal-item special" onClick={up.pick}>
          <Icon name="upload" size={40} />
          <span>{t('gallery.upload')}</span>
        </button>
        <button className="gal-item special" onClick={() => { ui.close(); ui.openPaint({ kind: 'newCharacter' }); }}>
          <Icon name="brush" size={40} />
          <span>{t('gallery.draw')}</span>
        </button>
        <Grid items={items} lang={lang} onPick={(it) => add(libName(it.names, lang), { type: 'library', id: it.id })} />
      </div>
      {up.input}
    </Modal>
  );
}

export function BackgroundGallery() {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const ui = useUi();
  const [q, setQ] = useState('');
  const items = useMemo(() => searchItems(getBackgrounds(), q), [q]);
  const up = useUpload((img) => {
    setBackground({ type: 'custom', data: img.data, w: img.w, h: img.h });
    ui.close();
  }, 800);
  return (
    <Modal title={t('top.background')} onClose={ui.close} wide>
      <div className="gal-tools">
        <label className="search">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('common.search')} aria-label={t('common.search')} />
        </label>
      </div>
      <div className="gallery bg">
        <button className="gal-item wide special" onClick={up.pick}>
          <Icon name="upload" size={40} />
          <span>{t('gallery.upload')}</span>
        </button>
        <button className="gal-item wide special" onClick={() => { ui.close(); ui.openPaint({ kind: 'background' }); }}>
          <Icon name="brush" size={40} />
          <span>{t('gallery.draw')}</span>
        </button>
        <button className="gal-item wide special" onClick={() => { setBackground({ type: 'none' }); ui.close(); }}>
          <Icon name="close" size={40} />
          <span>{t('gallery.noBackground')}</span>
        </button>
        <Grid items={items} lang={lang} wide onPick={(it) => { setBackground({ type: 'library', id: it.id }); ui.close(); }} />
      </div>
      {up.input}
    </Modal>
  );
}

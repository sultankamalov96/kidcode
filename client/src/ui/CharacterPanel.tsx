import { useT } from '../i18n';
import { useActiveScene, useProject } from '../store/project';
import { deleteCharacter, duplicateCharacter } from '../store/actions';
import { useUi } from '../store/ui';
import { imageUrl } from '../library';
import { useDrag } from '../workspace/drag';
import { MAX_CHARACTERS } from '../model/types';
import { Icon } from './Icon';

export function CharacterPanel() {
  const t = useT();
  const scene = useActiveScene();
  const selected = useProject((s) => s.selectedCharId);
  const select = useProject((s) => s.select);
  const ui = useUi();
  const overChar = useDrag((s) => s.overChar);
  const full = scene.characters.length >= MAX_CHARACTERS;

  return (
    <aside className="panel chars" aria-label={t('chars.title')}>
      <button
        className="add-btn"
        onClick={() => (full ? ui.showToast('toast.maxCharacters', 'error', { n: MAX_CHARACTERS }) : ui.open('addCharacter'))}
        title={t('chars.add')}
        aria-label={t('chars.add')}
      >
        <Icon name="plus" size={28} />
      </button>
      <div className="char-list">
        {scene.characters.map((c) => {
          const url = imageUrl(c.image);
          return (
            <div
              key={c.id}
              className={'char-card' + (c.id === selected ? ' on' : '') + (overChar === c.id ? ' drop-hot' : '')}
              data-drop-char={c.id}
              onClick={() => select(c.id)}
            >
              <div className="char-img">{url && <img src={url} alt="" draggable={false} />}</div>
              <div className="char-name" title={c.name}>{c.name}</div>
              {c.id === selected && (
                <div className="char-actions">
                  <button className="mini" title={t('chars.edit')} aria-label={t('chars.edit')} onClick={(e) => { e.stopPropagation(); ui.open('editCharacter', c.id); }}>
                    <Icon name="edit" size={18} />
                  </button>
                  <button
                    className="mini"
                    title={t('chars.duplicate')}
                    aria-label={t('chars.duplicate')}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!duplicateCharacter(c.id)) ui.showToast('toast.maxCharacters', 'error', { n: MAX_CHARACTERS });
                    }}
                  >
                    <Icon name="copy" size={18} />
                  </button>
                  <button
                    className="mini danger"
                    title={t('chars.delete')}
                    aria-label={t('chars.delete')}
                    onClick={(e) => {
                      e.stopPropagation();
                      ui.ask({ text: t('confirm.deleteCharacter', { name: c.name }), icon: 'trash', onYes: () => deleteCharacter(c.id) });
                    }}
                  >
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

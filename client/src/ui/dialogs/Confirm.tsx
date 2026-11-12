import { Modal } from '../Modal';
import { Icon } from '../Icon';
import { useT } from '../../i18n';
import { useUi } from '../../store/ui';

export function Confirm() {
  const t = useT();
  const c = useUi((s) => s.confirm);
  const close = useUi((s) => s.closeConfirm);
  if (!c) return null;
  return (
    <Modal title={t('confirm.title')} onClose={close} className="confirm">
      <div className="confirm-body">
        {c.icon && <div className="confirm-icon"><Icon name={c.icon} size={48} /></div>}
        <p>{c.text}</p>
      </div>
      <div className="row center">
        <button className="btn big" onClick={close}><Icon name="close" /> {t('common.no')}</button>
        <button className="btn big danger" onClick={() => { close(); c.onYes(); }}><Icon name="check" /> {t('common.yes')}</button>
      </div>
    </Modal>
  );
}

export function Toast() {
  const t = useT();
  const toast = useUi((s) => s.toast);
  if (!toast) return null;
  return <div className={'toast ' + toast.kind} role="status">{t(toast.key, toast.params)}</div>;
}

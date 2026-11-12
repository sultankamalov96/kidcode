// Рабочий логотип. Название продукта — открытый вопрос ТЗ, меняется в одном месте.
export const PRODUCT_NAME = 'KidCode';

export function Logo() {
  return (
    <a className="logo" href="/" aria-label={PRODUCT_NAME}>
      <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="8" width="16" height="24" rx="5" fill="#ffd23f" />
        <rect x="14" y="8" width="16" height="24" rx="5" fill="#4f9dff" />
        <rect x="26" y="8" width="12" height="24" rx="5" fill="#ff5c5c" />
        <circle cx="10" cy="20" r="3" fill="#fff" />
        <path d="M19 15 l6 5 -6 5" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
      <span>{PRODUCT_NAME}</span>
    </a>
  );
}

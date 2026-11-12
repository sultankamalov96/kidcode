let counter = 0;
/** Короткий уникальный идентификатор внутри сеанса. */
export function uid(prefix = 'id'): string {
  counter = (counter + 1) % 1e9;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

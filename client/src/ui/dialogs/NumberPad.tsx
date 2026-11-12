import { useEffect, useRef } from 'react';
import { Icon } from '../Icon';

/** Экранная цифровая клавиатура. С физической клавиатуры ввод тоже работает. */
export function NumberPad({
  value, onChange, onDone, maxLen = 2, secret = false,
}: {
  value: string;
  onChange: (v: string) => void;
  onDone?: () => void;
  maxLen?: number;
  secret?: boolean;
}) {
  // Первая нажатая цифра заменяет старое значение, а не дописывается к нему
  const fresh = useRef(value !== '');
  const add = (d: string) => {
    const base = fresh.current ? '' : value;
    fresh.current = false;
    onChange((base + d).slice(0, maxLen));
  };
  const erase = () => {
    fresh.current = false;
    onChange(value.slice(0, -1));
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        add(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        erase();
      } else if (e.key === 'Enter' && onDone) {
        e.preventDefault();
        onDone();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [value, onChange, onDone, maxLen]);

  return (
    <div className="numpad">
      <div className="numpad-display" aria-live="polite">
        {secret ? Array.from({ length: maxLen }, (_, i) => (
          <span key={i} className={'pin-dot' + (i < value.length ? ' on' : '')} />
        )) : value || ' '}
      </div>
      <div className="numpad-keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => add(d)}>{d}</button>
        ))}
        <button onClick={erase} aria-label="⌫"><Icon name="backspace" /></button>
        <button onClick={() => add('0')}>0</button>
        {onDone ? (
          <button className="ok" onClick={onDone} aria-label="OK"><Icon name="check" /></button>
        ) : <span />}
      </div>
    </div>
  );
}

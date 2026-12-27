'use client';
import { useId, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';

type Props<T> = {
  label: string;
  hideLabel?: boolean;
  placeholder: string;
  find: (text: string) => T[];
  keyOf: (item: T) => string;
  children: (item: T) => ReactNode;
  onPick: (item: T) => void;
  /** The highlighted result changed */
  onActive?: (item: T | null) => void;
  /** Return true when the text was handled, for example a pasted transcript */
  onText?: (text: string) => boolean;
  onFocus?: () => void;
  empty: string;
  /** Show results before anything is typed */
  openOnFocus?: boolean;
  autoFocus?: boolean;
  className?: string;
};

/** A text field with a list of results, usable with the keyboard and a screen reader */
export function Combobox<T>(props: Props<T>) {
  const { label, hideLabel, placeholder, find, keyOf, children, onPick, onActive, onText, onFocus, empty, openOnFocus, autoFocus, className } = props;
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const typed = text.trim() !== '';
  const results = open && (typed || openOnFocus) ? find(text) : [];
  const showList = open && (typed || (openOnFocus && results.length > 0));

  const highlight = (i: number, list = results) => {
    setActive(i);
    onActive?.(list[i] ?? null);
    document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: 'nearest' });
  };
  const change = (next: string) => {
    setText(next);
    setOpen(true);
    highlight(0, next.trim() || openOnFocus ? find(next) : []);
  };
  const close = () => { setOpen(false); onActive?.(null); };
  const pick = (item: T) => { setText(''); close(); onPick(item); };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return setOpen(true);
      if (results.length > 0) highlight((active + (event.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (typed && onText?.(text)) { setText(''); close(); } else if (results[active]) pick(results[active]);
    } else if (event.key === 'Escape') {
      if (open) event.preventDefault();
      close();
    }
  };
  const onPaste = (event: ClipboardEvent) => {
    if (!onText?.(event.clipboardData.getData('text'))) return;
    event.preventDefault();
    setText('');
    close();
  };

  return (
    <div className={`combo ${className ?? ''}`} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>{label}</label>
      <input ref={input} id={id} value={text} placeholder={placeholder} autoFocus={autoFocus} role="combobox" autoComplete="off" spellCheck={false}
        aria-expanded={showList} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${id}-${active}` : undefined}
        onChange={event => change(event.target.value)} onKeyDown={onKeyDown} onPaste={onPaste}
        onFocus={() => { onFocus?.(); setOpen(true); }} />
      {showList && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="combo-list">
          {results.map((item, i) => (
            <li key={keyOf(item)} id={`${id}-${i}`} role="option" aria-selected={i === active}
              onPointerEnter={event => { if (event.pointerType === 'mouse') highlight(i); }}
              onPointerDown={event => event.preventDefault()} onClick={() => pick(item)}>
              {children(item)}
            </li>
          ))}
          {results.length === 0 && <li className="combo-empty">{empty}</li>}
        </ul>
      )}
    </div>
  );
}

/* Actions and inputs, ported from Daira-Design-System/components/bundle.js (same props as index.d.ts). */
import { useId, useRef } from 'react';
import { cx, useControllable } from './helpers.js';
import { Icon } from './Icon.jsx';
import { FieldError } from './status.jsx';

// Button lives in its own module, so the landing can import it without the app's inputs.
export { Button } from './Button.jsx';

/* "−  value  +" with 44px round buttons and a mono value. */
export function Stepper({ value, defaultValue, onChange, min = 0, max = 10, step = 1, unit, format, label, decreaseLabel, increaseLabel, disabled, className }) {
  const [v, setV] = useControllable(value, defaultValue != null ? defaultValue : min, onChange);
  const fmt = (n) => (format ? format(n) : String(n) + (unit ? ' ' + unit : ''));
  function set(n) {
    n = Math.round(n / step) * step;
    n = +n.toFixed(4);
    setV(Math.min(max, Math.max(min, n)));
  }
  return (
    <div className={cx('dr-stepper', className)} role="group" aria-label={label}>
      <button type="button" className="dr-stepper-btn" onClick={() => set(v - step)} disabled={disabled || v <= min} aria-label={decreaseLabel || 'Decrease'}>
        <Icon name="minus" size={20} />
      </button>
      <bdi className="dr-stepper-value" aria-live="polite">{fmt(v)}</bdi>
      <button type="button" className="dr-stepper-btn" onClick={() => set(v + step)} disabled={disabled || v >= max} aria-label={increaseLabel || 'Increase'}>
        <Icon name="plus" size={20} />
      </button>
    </div>
  );
}

/* Pill segmented choice: 25/5 · 50/10, ع · FR · EN, create · join. */
export function SegmentedControl({ options = [], value, defaultValue, onChange, label, block, disabled, className }) {
  const [cur, setCur] = useControllable(value, defaultValue != null ? defaultValue : options[0] && options[0].value, onChange);
  const selected = Math.max(0, options.findIndex((option) => option.value === cur));
  function move(e) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || disabled) return;
    e.preventDefault();
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const step = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
    const next = (selected + step + options.length) % options.length;
    e.currentTarget.children[next]?.focus();
    setCur(options[next].value);
  }
  return (
    <div className={cx('dr-seg', block && 'dr-seg-block', className)} role="radiogroup" aria-label={label} onKeyDown={move}>
      {options.map((o, i) => {
        const on = o.value === cur;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} aria-label={o.name} tabIndex={i === selected ? 0 : -1} disabled={disabled} lang={o.lang} className={cx('dr-seg-opt', on && 'is-on')} onClick={() => setCur(o.value)}>
            <bdi>{o.label}</bdi>
          </button>
        );
      })}
    </div>
  );
}

function cleanCode(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/* Four code boxes (IBM Plex Mono 28px), auto-uppercase, paste fills all, always LTR. */
export function CodeInput({ length = 4, value, defaultValue, onChange, error, label, autoFocus, className }) {
  const [raw, setRaw] = useControllable(value, defaultValue || '', onChange);
  const val = cleanCode(raw).slice(0, length);
  const refs = useRef([]);
  const errId = useId();
  function focus(i) {
    const el = refs.current[Math.max(0, Math.min(length - 1, i))];
    if (el) { el.focus(); el.select(); }
  }
  function handleChange(i, e) {
    const typed = cleanCode(e.target.value);
    if (typed.length > 1) {
      const next = (val.slice(0, i) + typed).slice(0, length);
      setRaw(next);
      focus(next.length);
      return;
    }
    if (typed) {
      setRaw((val.slice(0, i) + typed + val.slice(i + 1)).slice(0, length));
      focus(i + 1);
    } else {
      setRaw(val.slice(0, i) + val.slice(i + 1));
    }
  }
  function handleKeyDown(i, e) {
    if (e.key === 'Backspace' && !val[i] && i > 0) {
      e.preventDefault();
      setRaw(val.slice(0, i - 1) + val.slice(i));
      focus(i - 1);
    }
  }
  function handlePaste(e) {
    const t = cleanCode((e.clipboardData || window.clipboardData).getData('text')).slice(0, length);
    if (t) { e.preventDefault(); setRaw(t); focus(t.length); }
  }
  const boxes = [];
  for (let i = 0; i < length; i++) {
    boxes.push(
      <input
        key={i}
        ref={(el) => { refs.current[i] = el; }}
        className={cx('dr-code-box', error && 'has-error')}
        value={val[i] || ''}
        inputMode="text" autoCapitalize="characters" autoComplete={i === 0 ? 'one-time-code' : 'off'} spellCheck={false}
        maxLength={length} autoFocus={autoFocus && i === 0}
        aria-label={(label || 'Code') + ' ' + (i + 1)}
        aria-invalid={error ? true : undefined} aria-describedby={error ? errId : undefined}
        onChange={(e) => handleChange(i, e)} onKeyDown={(e) => handleKeyDown(i, e)} onPaste={handlePaste}
        onFocus={(e) => e.target.select()}
      />
    );
  }
  return (
    <div className={cx('dr-code', className)}>
      <div className="dr-code-boxes" dir="ltr" role="group" aria-label={label}>{boxes}</div>
      <FieldError id={errId}>{error}</FieldError>
    </div>
  );
}

/* 48px text input with a label above and a one-sentence error after a grey dot. */
export function TextField({ label, error, className, id, ...rest }) {
  const autoId = useId();
  const fid = id || autoId;
  return (
    <div className={cx('dr-field', className)}>
      {label ? <label htmlFor={fid} className="dr-field-label">{label}</label> : null}
      <input
        type="text" {...rest} id={fid} className={cx('dr-input', error && 'has-error')}
        aria-invalid={error ? true : undefined} aria-describedby={error ? fid + '-err' : undefined}
      />
      <FieldError id={fid + '-err'}>{error}</FieldError>
    </div>
  );
}

/* Settings row with a switch. The whole row is the 48px target. */
export function Switch({ label, checked, defaultChecked, onChange, className }) {
  const [on, setOn] = useControllable(checked, !!defaultChecked, onChange);
  return (
    <button type="button" role="switch" aria-checked={!!on} className={cx('dr-switch-row', className)} onClick={() => setOn(!on)}>
      <span className="dr-switch-label">{label}</span>
      <span className={cx('dr-switch', on && 'is-on')} aria-hidden="true"><span className="dr-switch-thumb" /></span>
    </button>
  );
}

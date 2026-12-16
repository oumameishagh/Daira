/* Surfaces, ported from Daira-Design-System/components/bundle.js, plus ToastHost and ConfirmSheet. */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cx } from './helpers.js';
import { Button } from './Button.jsx';

/* #FFFDF8 card, radius 16, hairline border, no shadow. Becomes a button when given onClick. */
export function Card({ as, className, children, ...rest }) {
  const Tag = as || (rest.onClick ? 'button' : 'div');
  return (
    <Tag {...rest} type={Tag === 'button' ? 'button' : undefined} className={cx('dr-card', Tag === 'button' && 'dr-card-action', className)}>
      {children}
    </Tag>
  );
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* Bottom sheet over an ink-20 scrim (or `inline`). Escape and scrim tap call onClose.
   Focus moves into the sheet when it opens, stays inside while open, and returns when it closes.
   `label` names the dialog when it has no visible title. */
export function BottomSheet({ open = true, title, label, onClose, inline, children, className }) {
  const titleId = useId();
  const sheetRef = useRef(null);
  /* Remember what had focus when the sheet opened, during that render: by the time effects run, a field
     inside the sheet may already have taken focus with autoFocus. */
  const focused = () => (typeof document === 'undefined' ? null : document.activeElement);
  const [opener, setOpener] = useState(() => (open ? focused() : null));
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpener(focused());
  }

  useEffect(() => {
    if (!open || inline) return undefined;
    function onKey(e) {
      if (e.key === 'Escape' && onClose) onClose();
      if (e.key === 'Tab' && sheetRef.current) {
        const items = [...sheetRef.current.querySelectorAll(FOCUSABLE)].filter((x) => x.tabIndex >= 0 && x.getClientRects().length);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && (active === first || active === sheetRef.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, inline, onClose]);

  useEffect(() => {
    if (!open || inline) return undefined;
    const prev = opener;
    const el = sheetRef.current;
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true }); // it may still be rising into view
    return () => { if (prev && prev.focus && document.contains(prev)) prev.focus(); };
  }, [open, inline, opener]);

  if (!open) return null;
  const sheet = (
    <div
      ref={sheetRef} tabIndex={-1}
      className={cx('dr-sheet', inline && 'is-inline', className)} role="dialog"
      aria-modal={inline ? undefined : 'true'} aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : label}
    >
      <span className="dr-sheet-handle" aria-hidden="true" />
      {title ? <h2 id={titleId} className="dr-sheet-title">{title}</h2> : null}
      <div className="dr-sheet-body">{children}</div>
    </div>
  );
  if (inline) return sheet;
  return createPortal(
    <div className="dr-sheet-scrim" onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      {sheet}
    </div>,
    document.body,
  );
}

/* A question with a primary confirm and a secondary cancel, e.g. "End the session for you only?". */
export function ConfirmSheet({ open, title, text, confirmLabel, cancelLabel, onConfirm, onCancel, busy }) {
  return (
    <BottomSheet open={open} title={title} onClose={onCancel}>
      {text ? <p className="dr-sheet-text">{text}</p> : null}
      <div className="dr-sheet-actions">
        <Button block onClick={onConfirm} disabled={busy}>{confirmLabel}</Button>
        <Button block variant="secondary" onClick={onCancel}>{cancelLabel}</Button>
      </div>
    </BottomSheet>
  );
}

/* Card-style toast with a 10px status dot. `quiet` drops its own live role when a live region wraps it. */
export function Toast({ status = 'focus', children, className, quiet }) {
  return (
    <div className={cx('dr-toast', className)} role={quiet ? undefined : 'status'} aria-live={quiet ? undefined : 'polite'}>
      <span className={'dr-toast-dot is-' + status} aria-hidden="true" />
      <span className="dr-toast-text">{children}</span>
    </div>
  );
}

const ToastContext = createContext(() => {});

/* Holds the toast queue: top centre, each gone after 3 s, at most three at once. */
export function ToastHost({ children }) {
  const [items, setItems] = useState([]);
  const timers = useRef(new Set());
  const show = useCallback((text, status = 'focus') => {
    const id = Date.now() + Math.random();
    setItems((xs) => [...xs.slice(-2), { id, text, status }]);
    const t = setTimeout(() => {
      timers.current.delete(t);
      setItems((xs) => xs.filter((x) => x.id !== id));
    }, 3000);
    timers.current.add(t);
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="dr-toast-region" role="status" aria-live="polite">
        {items.map((x) => <Toast key={x.id} status={x.status} quiet>{x.text}</Toast>)}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

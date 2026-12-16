/* Status pieces, ported from Daira-Design-System/components/bundle.js. */
import { cx } from './helpers.js';
import { Icon } from './Icon.jsx';

/* An error under a field or a form, in plain words. Grey, never red (brief §13): the dot carries no alarm
   colour. role="alert" reads it out when it appears; `id` lets a field point at it with aria-describedby.
   Nothing is rendered without a message. */
export function FieldError({ id, children, className }) {
  if (!children) return null;
  return (
    <p id={id} className={cx('dr-field-error', className)} role="alert">
      <span className="dr-err-dot" aria-hidden="true" />{children}
    </p>
  );
}

/* Small pill: `primary` for «رقم قياسي شخصي جديد», `neutral` for «بيانات تجريبية». */
export function Chip({ tone = 'neutral', icon, children, className }) {
  return (
    <span className={cx('dr-chip', 'dr-chip-' + tone, className)}>
      {icon ? <Icon name={icon} size={16} /> : null}
      <span>{children}</span>
    </span>
  );
}

/* A circle code in mono (K7M2). With onShare it becomes a share button with the share icon. */
export function CodeChip({ code, onShare, shareLabel, className }) {
  const text = <bdi className="dr-codechip-code" dir="ltr">{code}</bdi>;
  if (onShare) {
    return (
      <button type="button" className={cx('dr-codechip', 'is-action', className)} onClick={onShare} aria-label={(shareLabel || 'Share code') + ' ' + code}>
        {text}
        <Icon name="share" size={16} />
      </button>
    );
  }
  return <span className={cx('dr-codechip', className)}>{text}</span>;
}

/* Live state of a circle: active → teal dot + primary text ("3 studying now"); otherwise muted ("idle"). */
export function LiveBadge({ active, children, className }) {
  return (
    <span className={cx('dr-live', active && 'is-active', className)}>
      <span className="dr-live-dot" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/* Thin teal bar with "8/10" in mono; fills from inline-start. */
export function ProgressBar({ value, max, label, showValue, className, 'aria-label': ariaLabel }) {
  const m = max || 1;
  const v = Math.max(0, Math.min(m, value || 0));
  return (
    <div className={cx('dr-progress', className)}>
      {label ? <span className="dr-progress-label">{label}</span> : null}
      <div className="dr-progress-row">
        <div className="dr-progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={m} aria-valuenow={v} aria-label={label || ariaLabel}>
          <div className="dr-progress-fill" style={{ inlineSize: (v / m) * 100 + '%' }} />
        </div>
        {showValue === false ? null : <bdi className="dr-progress-value">{v + '/' + m}</bdi>}
      </div>
    </div>
  );
}

/* A person's initial in a circle (36px next to the greeting). */
export function Avatar({ initial, name, size = 36, className }) {
  return (
    <span
      className={cx('dr-avatar', className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      role={name ? 'img' : undefined} aria-label={name || undefined}
    >
      <span aria-hidden={name ? 'true' : undefined}>{initial}</span>
    </span>
  );
}

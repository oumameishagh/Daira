/* The dot language: rings, clusters, wheels. Ported from Daira-Design-System/components/bundle.js,
   plus FormingRing (dots gathering into a ring) and Ripple (one expanding ring, once). */
import { useEffect, useRef, useState } from 'react';
import { clamp01, cx, dotRadius, motionPaused, ringPoint, seed, useDir } from './helpers.js';
import { Icon } from './Icon.jsx';

/* 24 dots around an initial, coloured by status. Pulses once when it comes back from `left`. */
export function MemberCluster({ initial, status = 'focus', size = 44, label, className }) {
  const n = 24;
  const prev = useRef(status);
  const [pulses, setPulses] = useState(0);
  useEffect(() => {
    if (prev.current === 'left' && status !== 'left') setPulses((x) => x + 1);
    prev.current = status;
  }, [status]);
  const c = size / 2, R = c - 3;
  const dots = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    dots.push(
      <circle key={i} cx={(c + Math.sin(a) * R).toFixed(2)} cy={(c - Math.cos(a) * R).toFixed(2)} r={(1.5 * (0.85 + 0.35 * Math.pow(seed(i + 7), 3))).toFixed(2)} />
    );
  }
  return (
    <span key={pulses} className={cx('dr-cluster', 'is-' + status, pulses > 0 && 'is-back', className)} style={{ width: size, height: size }} role="img" aria-label={label || initial}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true"><g className="dr-cluster-dots">{dots}</g></svg>
      <span className="dr-cluster-initial" aria-hidden="true" style={{ fontSize: Math.round(size * 0.34) }}>{initial}</span>
    </span>
  );
}

const CORNER_SETS = [[], [0.125], [0.125, 0.625], [0.875, 0.125, 0.375], [0.875, 0.125, 0.375, 0.625]];

/* The dot ring: session timer (one dot per 10 s) or a circle's idle ring, with member clusters around it. */
export function DotRing({ size = 340, dots = 300, progress, phase = 'focus', members = [], memberSize = 44, dir: dirProp, children, className }) {
  const [ref, dir] = useDir(dirProp);
  const p = clamp01(progress);
  const c = size / 2;
  /* Up to four members sit in the corners, where a square box has room, so the ring can stay large;
     five to eight are spread evenly and the ring shrinks to make room. */
  const corners = members.length > 0 && members.length <= 4;
  const ms = memberSize;
  const R = !members.length ? c - 4 : corners ? Math.min(c - 4, (c - ms / 2) * Math.SQRT2 - 14 - ms / 2 - 10) : c - ms - 20;
  const dr = dotRadius(R, dots, 0.45, 1, 2.6);
  const circles = [];
  for (let i = 0; i < dots; i++) {
    const f = i / dots;
    const pt = ringPoint(c, c, R, f, dir);
    const lit = phase !== 'idle' && f < p - 1e-9;
    const cls = phase === 'idle' ? 'dr-dot-idle' : lit ? (phase === 'break' ? 'dr-dot-break' : 'dr-dot-focus') : 'dr-dot-unlit';
    circles.push(<circle key={i} className={cls} cx={pt[0].toFixed(2)} cy={pt[1].toFixed(2)} r={(dr * (0.8 + 0.45 * Math.pow(seed(i), 3))).toFixed(2)} />);
  }
  const Rm = R + ms / 2 + 10;
  const placed = members.map((m, k) => {
    const f = corners ? CORNER_SETS[members.length][k] : (k + 0.5) / members.length;
    const a = f * Math.PI * 2;
    const ux = Math.sin(a) * (dir === 'rtl' ? -1 : 1), uy = -Math.cos(a);
    const drift = m.status === 'left' ? 14 : 0;
    return (
      <div
        key={m.id || m.initial || k} className="dr-ring-member"
        style={{ left: c + ux * Rm + 'px', top: c + uy * Rm + 'px', '--dx': (ux * drift).toFixed(1) + 'px', '--dy': (uy * drift).toFixed(1) + 'px' }}
      >
        <MemberCluster initial={m.initial} status={m.status} size={ms} label={m.label} />
      </div>
    );
  });
  return (
    <div ref={ref} className={cx('dr-ring', 'is-' + phase, className)} style={{ width: size, height: size }}>
      <svg className="dr-ring-svg" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <g className="dr-ring-dots">{circles}</g>
      </svg>
      {placed}
      {children ? <div className="dr-ring-center">{children}</div> : null}
    </div>
  );
}

const GOALS = [
  { key: 'study', icon: 'book', cls: 'study' },
  { key: 'breaks', icon: 'cup', cls: 'breaks' },
  { key: 'sleep', icon: 'moon', cls: 'sleep' },
  { key: 'phoneFree', icon: 'device-mobile-off', cls: 'phone-free' },
];

/* Four-arc balance wheel (study, breaks, sleep, phone-free) with an optional icon legend. */
export function MiniWheel({ values = {}, dots = 160, rows = 2, size = 112, dir: dirProp, labels, details, label, children, className }) {
  const [ref, dir] = useDir(dirProp);
  const c = size / 2, gap = 3 / 360, span = 0.25 - gap;
  const perRow = Math.round(dots / rows), perArc = Math.round(perRow / 4);
  const circles = [];
  for (let r = 0; r < rows; r++) {
    const R = c - 3 - r * Math.max(5, size * 0.055);
    const rad = dotRadius(R, perRow, 0.42, 0.9, 2.4);
    GOALS.forEach((g, q) => {
      const lit = Math.round(perArc * clamp01(values[g.key]));
      for (let j = 0; j < perArc; j++) {
        const f = q * 0.25 + gap / 2 + (perArc > 1 ? j / (perArc - 1) : 0) * span;
        const pt = ringPoint(c, c, R, f, dir);
        circles.push(
          <circle key={r + '-' + q + '-' + j} className={j < lit ? 'dr-dot-' + g.cls : 'dr-dot-unlit'} cx={pt[0].toFixed(2)} cy={pt[1].toFixed(2)} r={(rad * (0.85 + 0.3 * Math.pow(seed(r * 997 + q * 61 + j), 3))).toFixed(2)} />
        );
      }
    });
  }
  return (
    <div ref={ref} className={cx('dr-wheel', className)} role={label ? 'img' : undefined} aria-label={label}>
      <div className="dr-wheel-svg" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">{circles}</svg>
        {children ? <div className="dr-wheel-center">{children}</div> : null}
      </div>
      {labels ? (
        <ul className="dr-legend">
          {GOALS.map((g) => (
            <li key={g.key} className={'dr-legend-item is-' + g.cls}>
              <Icon name={g.icon} size={18} />
              <span className="dr-legend-label">{labels[g.key]}</span>
              {details && details[g.key] ? <bdi className="dr-legend-detail">{details[g.key]}</bdi> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* Seven day dots: full = 4/4, half = 2–3, empty ring = 0–1, null = a day still to come. */
export function StreakDots({ days = [], labels = [], label, className }) {
  return (
    <ol className={cx('dr-streak', className)} aria-label={label}>
      {days.map((s, i) => {
        const st = s == null ? 'future' : s >= 4 ? 'full' : s >= 2 ? 'half' : 'empty';
        return (
          <li key={i} className={'dr-streak-day is-' + st}>
            <svg className="dr-streak-dot" width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
              <circle className="dr-streak-ring" cx={10} cy={10} r={8.25} />
              {st === 'full' ? <circle className="dr-streak-fill" cx={10} cy={10} r={8.25} /> : null}
              {st === 'half' ? <path className="dr-streak-fill dr-streak-half" d="M10 1.75A8.25 8.25 0 0 0 10 18.25Z" /> : null}
            </svg>
            <span className="dr-streak-label" aria-hidden="true">{labels[i]}</span>
            <span className="dr-sr">{(labels[i] || '') + ' ' + (s == null ? '' : s + '/4')}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* 60 dots slowly turning: Daira's only loading indicator. */
export function Loader({ size = 48, label, className }) {
  const n = 60, c = size / 2, R = c - 2.5;
  const rad = dotRadius(R, n, 0.42, 0.7, 1.6);
  const circles = [];
  for (let i = 0; i < n; i++) {
    const pt = ringPoint(c, c, R, i / n, 'ltr');
    circles.push(<circle key={i} cx={pt[0].toFixed(2)} cy={pt[1].toFixed(2)} r={rad.toFixed(2)} opacity={(0.12 + 0.88 * Math.pow(i / (n - 1), 1.6)).toFixed(3)} />);
  }
  return (
    <span className={cx('dr-loader', className)} role="status" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true"><g className="dr-loader-dots">{circles}</g></svg>
      <span className="dr-sr">{label || 'Loading'}</span>
    </span>
  );
}

/* A ring of ink dots that gathers from scattered positions over 1.2 s, optionally with the wood sukūn
   ring at its centre. Under reduced motion or "Pause motion" it is simply there, already formed. */
export function FormingRing({ dots = 120, size = 80, sukun = true, className }) {
  const [scattered, setScattered] = useState(() => !motionPaused());
  useEffect(() => {
    if (!scattered) return undefined;
    let r2 = 0;
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setScattered(false)); });
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); };
  }, []); // once: the ring forms when it first appears
  const c = size / 2, R = c - 3;
  const rad = dotRadius(R, dots, 0.42, 0.9, 2.2);
  const circles = [];
  for (let i = 0; i < dots; i++) {
    const pt = ringPoint(c, c, R, i / dots, 'ltr');
    const sx = (seed(i * 3 + 1) - 0.5) * size * 1.6;
    const sy = (seed(i * 3 + 2) - 0.5) * size * 1.6;
    circles.push(
      <circle
        key={i} className="dr-forming-dot" cx={pt[0].toFixed(2)} cy={pt[1].toFixed(2)}
        r={(rad * (0.85 + 0.35 * Math.pow(seed(i), 3))).toFixed(2)}
        style={{ '--sx': sx.toFixed(1) + 'px', '--sy': sy.toFixed(1) + 'px', transitionDelay: (seed(i * 5) * 0.25).toFixed(3) + 's' }}
      />
    );
  }
  return (
    <svg className={cx('dr-forming', scattered && 'is-scattered', className)} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {circles}
      {sukun ? <circle className="dr-forming-sukun" cx={c} cy={c} r={(R * 0.2).toFixed(2)} /> : null}
    </svg>
  );
}

/* One ring of teal dots expanding and fading, once (celebration and the landing's completion).
   The parent must be position: relative. Nothing is drawn under reduced motion. */
export function Ripple({ dots = 48, size = 160, className }) {
  const c = size / 2, R = c - 3;
  const rad = dotRadius(R, dots, 0.35, 1, 2);
  const circles = [];
  for (let i = 0; i < dots; i++) {
    const pt = ringPoint(c, c, R, i / dots, 'ltr');
    circles.push(<circle key={i} cx={pt[0].toFixed(2)} cy={pt[1].toFixed(2)} r={rad.toFixed(2)} />);
  }
  return (
    <svg className={cx('dr-ripple', className)} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <g className="dr-ripple-dots">{circles}</g>
    </svg>
  );
}

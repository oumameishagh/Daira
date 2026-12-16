/* The design system's Loader, ported from Daira-Design-System/components/bundle.js (same props as
   index.d.ts). Its own module: the app shell shows it while the app chunk loads, so it ships with the
   landing, and the other dot components do not. */
import { cx, dotRadius, ringPoint } from './helpers.js';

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

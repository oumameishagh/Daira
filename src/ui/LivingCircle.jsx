import { memo, useEffect, useRef } from 'react';
import { clamp01, cx } from './helpers.js';

const TICKS = Array.from({ length: 80 }, (_, i) => {
  const angle = i * Math.PI / 40;
  return [100 + 75 * Math.sin(angle), 100 - 75 * Math.cos(angle)];
});

const ringTicks = TICKS.map(([x, y], i) => (
  <circle key={i} className="living-tick" cx={x} cy={y} r={i % 5 === 0 ? 1.5 : 0.85} />
));

const ParticipantOrbs = memo(function ParticipantOrbs({ members }) {
  return members.map((member, i) => {
    const angle = i / members.length * 2 * Math.PI;
    const distance = member.status === 'left' ? 45 : 37.5;
    return (
      <div
        className="living-member" key={member.id}
        style={{ left: `${50 + Math.sin(angle) * distance}%`, top: `${50 - Math.cos(angle) * distance}%` }}
      >
        <span role="img" aria-label={member.label} className={cx('living-orb', 'is-' + member.status)}>
          <bdi aria-hidden="true">{member.initial}</bdi>
        </span>
      </div>
    );
  });
});

export function LivingCircle({ members = [], phase = 'idle', progress = 0, complete = false, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const ring = ref.current;
    let visible = true;
    const update = () => ring.toggleAttribute('data-inactive', !visible || document.hidden);
    const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }) : null;
    observer?.observe(ring);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const percent = (complete ? 1 : clamp01(progress)) * 100;
  return (
    <div ref={ref} className={cx('living-circle', 'is-' + phase, complete && 'is-complete')} dir="ltr">
      <div className="living-pulse" aria-hidden="true" />
      <svg className="living-tracks" viewBox="0 0 200 200" aria-hidden="true">
        <circle className="living-guide" cx="100" cy="100" r="92" />
        <circle className="living-guide is-inner" cx="100" cy="100" r="62" />
        {ringTicks}
        {percent > 0 ? <circle
          className="living-progress" cx="100" cy="100" r="75" pathLength="100"
          strokeDasharray={`${percent} 100`} transform="rotate(-90 100 100)"
        /> : null}
      </svg>
      {complete ? <svg className="living-burst" viewBox="0 0 200 200" aria-hidden="true">
        <g>{TICKS.filter((_, i) => i % 2 === 0).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1 : 1.7} />)}</g>
      </svg> : null}
      <ParticipantOrbs members={members} />
      {children ? <div className="living-center" dir="auto">{children}</div> : null}
    </div>
  );
}

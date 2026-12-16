/* Evening check-in (brief §20): two questions, then today's wheel closes on the answers and shows the
   day's score. */
import { useEffect, useState } from 'react';
import { BottomSheet, Button, MiniWheel, Stepper, motionPaused } from '../../ui/index.js';
import { fmtHours, useT } from '../../i18n/app.js';
import { useLang } from '../../i18n/index.jsx';
import { saveCheckin } from '../../firebase/api.js';
import { dayFractions, dayPoints } from '../../lib/score.js';

const CLOSE_MS = 1400;
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/* 0 → 1 over `ms` once `running`; straight to 1 when motion is paused or reduced. */
function useProgress(running, ms) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    if (motionPaused()) { setK(1); return undefined; }
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      const x = Math.min(1, (now - t0) / ms);
      setK(easeInOut(x));
      if (x < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [running, ms]);
  return k;
}

const mix = (from, to, k) => Object.fromEntries(Object.keys(to).map((g) => [g, from[g] + (to[g] - from[g]) * k]));

/* `day` is today's day doc (live), `goals` the user's goals. onClose(saved). */
export default function CheckinSheet({ uid, day, goals, onClose }) {
  const t = useT();
  const { lang } = useLang();
  const d = day || {};
  const [sleepH, setSleepH] = useState(() => (typeof d.sleepH === 'number' ? d.sleepH : goals.sleepH));
  const [phoneFreeH, setPhoneFreeH] = useState(() => (typeof d.phoneFreeH === 'number' ? d.phoneFreeH : 0));
  const [from, setFrom] = useState(null); // today's wheel before the answers: it closes from there
  const [err, setErr] = useState(false);
  const k = useProgress(!!from, CLOSE_MS);

  function save(e) {
    e.preventDefault();
    if (from) return;
    setFrom(dayFractions(d, goals));
    // Saved on the device at once; the wheel does not wait for the server.
    saveCheckin(uid, { sleepH, phoneFreeH }).catch(() => setErr(true));
  }

  const hours = (v) => fmtHours(lang, v);
  const steppers = { decreaseLabel: t('decrease'), increaseLabel: t('increase'), step: 0.5, min: 0, format: hours };

  const answered = { ...d, sleepH, phoneFreeH };
  const { score } = dayPoints(answered, goals);

  // One sheet for both steps: switching only its content keeps it in place, and focus with it.
  return (
    <BottomSheet title={t('checkin_title')} onClose={() => onClose(!!from)} className="checkin-sheet">
      {from ? (
        <>
          <div className="checkin-done">
            <MiniWheel values={mix(from, dayFractions(answered, goals), k)} dots={160} size={128} label={t('day_score', { n: score })}>
              {k >= 1 ? <bdi className="checkin-score" aria-hidden="true">{score}/4</bdi> : null}
            </MiniWheel>
            <p className="checkin-done-text" role="status">{t('checkin_done')}</p>
          </div>
          {err ? <p className="dr-field-error" role="alert"><span className="dr-err-dot" aria-hidden="true" />{t('save_err')}</p> : null}
          <Button block autoFocus onClick={() => onClose(true)}>{t('finish')}</Button>
        </>
      ) : (
        <form className="sheet-form" onSubmit={save} noValidate>
          <div className="sheet-field">
            <span className="dr-field-label" aria-hidden="true">{t('sleep_q')}</span>
            <Stepper value={sleepH} onChange={setSleepH} max={12} label={t('sleep_q')} {...steppers} />
          </div>
          <div className="sheet-field">
            <span className="dr-field-label" aria-hidden="true">{t('phone_q')}</span>
            <Stepper value={phoneFreeH} onChange={setPhoneFreeH} max={6} label={t('phone_q')} {...steppers} />
          </div>
          <Button type="submit" block>{t('save')}</Button>
        </form>
      )}
    </BottomSheet>
  );
}

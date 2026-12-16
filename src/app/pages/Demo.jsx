import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/app.js';
import { initialOf } from '../../lib/names.js';
import { dayFractions, dayPoints } from '../../lib/score.js';
import { Button, Card, Chip, Icon, MiniWheel } from '../../ui/index.js';
import { LivingCircle } from '../../ui/LivingCircle.jsx';
import { demoWeek } from '../demo.js';

const FOCUS_SECONDS = 12;
const { today, days, goals } = demoWeek();
const sampleDay = days[today];
const controls = {
  intro: { title: 'demo_create_title', description: 'demo_problem', action: 'demo_create', icon: 'plus', next: 'created' },
  created: { title: 'demo_circle', description: 'demo_join_note', action: 'demo_join', icon: 'users', next: 'joined' },
  joined: { title: 'demo_joined_title', description: 'living_lobby', action: 'demo_start', icon: 'play', next: 'focus' },
  focus: { title: 'focus', description: 'phone_down', action: 'demo_skip', icon: 'arrow-forward', next: 'done' },
  done: { title: 'done_title', description: 'demo_done_note' },
};

export default function Demo() {
  const t = useT();
  const [step, setStep] = useState('intro');
  const [remaining, setRemaining] = useState(FOCUS_SECONDS);
  const control = controls[step];
  const previous = useRef(step);
  const title = useRef(null);

  useEffect(() => {
    if (previous.current !== step) title.current?.focus({ preventScroll: true });
    previous.current = step;
    if (step !== 'focus') return undefined;
    const deadline = Date.now() + FOCUS_SECONDS * 1000;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setStep('done');
    };
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [step]);

  const focus = step === 'focus';
  const done = step === 'done';
  const count = step === 'intro' ? 0 : step === 'created' ? 1 : 4;
  const members = Array.from({ length: count }, (_, index) => {
    const name = t(`demo_name_${index + 1}`);
    return { id: index, initial: initialOf(name), label: name, status: focus || done ? 'focus' : 'idle' };
  });

  return (
    <div className="demo">
      <header>
        <Chip tone="primary">{t('demo_label')}</Chip>
        <h1 className="page-title">{t('demo_title')}</h1>
      </header>
      <div className="demo-layout">
        <section className="demo-stage" aria-labelledby="demo-circle-title">
          <h2 id="demo-circle-title">{t('living_title')}</h2>
          <LivingCircle phase={focus || done ? 'focus' : 'idle'} members={members} progress={done ? 1 : focus ? 1 - remaining / FOCUS_SECONDS : 0} complete={done}>
            {focus ? <bdi className="session-time" dir="ltr" role="timer">00:{String(remaining).padStart(2, '0')}</bdi> : (
              <Icon name={done ? 'check' : 'users'} size={42} />
            )}
          </LivingCircle>
          <p>{t(step === 'intro' ? 'demo_circle_preview' : 'demo_circle')}</p>
        </section>
        <Card as="section" className="demo-controls" aria-labelledby="demo-step">
          <h2 id="demo-step" ref={title} tabIndex={-1}>{t(control.title)}</h2>
          <p className="page-sub">{t(control.description)}</p>
          {done ? <div className="balance-overview">
            <MiniWheel values={dayFractions(sampleDay, goals)} dots={64} size={64}>
              <bdi className="demo-day-score" dir="ltr">{dayPoints(sampleDay, goals).score}/4</bdi>
            </MiniWheel>
            <span>{t('balance_today')} · {t('balance_points')}</span>
          </div> : null}
          <div className="demo-actions">
            {done ? <>
              <Button href="/week?demo=1&from=demo" icon="chart-donut">{t('demo_week')}</Button>
              <Button variant="text" onClick={() => { setRemaining(FOCUS_SECONDS); setStep('intro'); }}>{t('demo_again')}</Button>
            </> : (
              <Button icon={control.icon} onClick={() => setStep(control.next)}>{t(control.action)}</Button>
            )}
          </div>
        </Card>
      </div>
      <div><Button variant="text" icon="arrow-back" href="/">{t('demo_landing')}</Button></div>
    </div>
  );
}

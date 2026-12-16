/* Daily goals /goals: four goals with a live preview wheel (brief §15). */
import { useEffect, useState } from 'react';
import { Button, Icon, MiniWheel, SegmentedControl, Stepper } from '../../ui/index.js';
import { fmtHours, useT } from '../../i18n/app.js';
import { useLang } from '../../i18n/index.jsx';
import { getProfile, saveGoals } from '../../firebase/api.js';
import { getUser } from '../../lib/prefs.js';
import { navigate } from '../../router.jsx';
import { DEFAULT_GOALS, GOALS, PATTERNS, cleanGoals, previewFractions } from '../goals.js';

export default function Goals({ query }) {
  const t = useT();
  const { lang } = useLang();
  const fromSettings = query.get('from') === 'settings';
  const [goals, setGoals] = useState(DEFAULT_GOALS);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const user = getUser();

  /* Start from the saved goals when there are some (coming back from Settings). */
  useEffect(() => {
    let alive = true;
    if (user) getProfile(user.uid).then((p) => { if (alive && p && p.goals) setGoals(cleanGoals(p.goals)); }).catch(() => {});
    return () => { alive = false; };
  }, [user && user.uid]);

  const set = (field) => (value) => setGoals((g) => ({ ...g, [field]: value }));

  async function onSave() {
    if (busy || !user) return;
    setBusy(true);
    setSaveError(false);
    try {
      await saveGoals(user.uid, goals);
      navigate(fromSettings ? '/settings' : '/home');
    } catch {
      setSaveError(true);
      setBusy(false);
    }
  }

  return (
    <div className="goals">
      {fromSettings ? (
        <a className="icon-link" href="/settings" aria-label={t('back')}><Icon name="arrow-back" /></a>
      ) : null}
      <header className="page-head">
        <h1 className="page-title">{t('goals_title')}</h1>
        <p className="page-sub">{t('goals_sub')}</p>
      </header>

      <MiniWheel values={previewFractions(goals)} dots={160} size={128} className="goals-wheel" />

      <ul className="goal-rows">
        {GOALS.map((g) => (
          <li key={g.key} className="goal-row">
            <span className={'goal-dot is-' + g.cls} aria-hidden="true" />
            <Icon name={g.icon} size={22} className="goal-icon" />
            <span className="goal-text">
              <span className="goal-label">{t(g.label)}</span>
              {g.key === 'breaks' ? <span className="goal-hint">{t('session_pattern')}</span> : null}
              {g.hint ? <span className="goal-hint">{t(g.hint)}</span> : null}
            </span>
            <span className="goal-control">
              {g.key === 'breaks' ? (
                <SegmentedControl
                  options={PATTERNS.map((p) => ({ value: p.value, label: p.value }))}
                  value={goals.pattern} onChange={set('pattern')} label={t('session_pattern')}
                />
              ) : (
                <Stepper
                  value={goals[g.field]} onChange={set(g.field)} min={g.min} max={g.max} step={g.step}
                  format={(v) => fmtHours(lang, v)} label={t(g.label)}
                  decreaseLabel={t('decrease')} increaseLabel={t('increase')}
                />
              )}
            </span>
          </li>
        ))}
      </ul>

      <div className="page-actions">
        <Button block onClick={onSave} disabled={busy}>{t('save')}</Button>
        {saveError ? (
          <p className="dr-field-error" role="alert"><span className="dr-err-dot" aria-hidden="true" />{t('save_err')}</p>
        ) : null}
      </div>
    </div>
  );
}

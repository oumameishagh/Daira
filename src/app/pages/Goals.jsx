/* Daily goals /goals: four goals with a live preview wheel (brief §15). */
import { useState } from 'react';
import { Button, FieldError, Icon, MiniWheel, SegmentedControl, Stepper } from '../../ui/index.js';
import { fmtHours, useT } from '../../i18n/app.js';
import { useLang } from '../../i18n/index.jsx';
import { saveGoals } from '../../firebase/api.js';
import { getUser } from '../../lib/prefs.js';
import { navigate } from '../../router.jsx';
import { useProfile } from '../data.js';
import { GOALS, PATTERN_OPTIONS, cleanGoals, previewFractions } from '../goals.js';

export default function Goals({ query }) {
  const t = useT();
  const { lang } = useLang();
  const fromSettings = query.get('from') === 'settings';
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const user = getUser();
  const uid = user && user.uid;
  const profile = useProfile(uid);
  const goals = { ...cleanGoals(profile.data?.goals), ...draft };
  const disabled = busy || !profile.ready || !!profile.error;
  const set = (field) => (value) => setDraft((prev) => ({ ...prev, [field]: value }));

  async function onSave() {
    if (disabled || !user) return;
    setBusy(true);
    setSaveError(false);
    try {
      await saveGoals(user.uid, goals);
      if (fromSettings) navigate('/settings');
      else navigate(query.get('create') === '1' ? '/home?create=1' : '/home');
    } catch {
      setSaveError(true);
      setBusy(false);
    }
  }

  return (
    <div className="goals onboarding-card" aria-busy={busy || !profile.ready}>
      {fromSettings ? (
        <a className="icon-link" href="/settings" aria-label={t('back')}><Icon name="arrow-back" /></a>
      ) : null}
      {fromSettings ? null : (
        <div className="onboard-top">
          <span>{t('onboard_step', { n: 2 })}</span>
          <span className="onboard-progress" data-step="2" aria-hidden="true"><i /><i /></span>
        </div>
      )}
      <header className="page-head">
        <h1 className="page-title">{t('goals_title')}</h1>
        <p className="page-sub">{t('goals_sub')}</p>
      </header>

      <div className="goal-preview">
        <MiniWheel values={previewFractions(goals)} dots={120} size={110} className="goals-wheel" label={t('goal_preview')} />
        <span>{t('goal_preview')}</span>
      </div>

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
                  options={PATTERN_OPTIONS}
                  value={goals.pattern} onChange={set('pattern')} label={t('session_pattern')} disabled={disabled}
                />
              ) : (
                <Stepper
                  value={goals[g.field]} onChange={set(g.field)} min={g.min} max={g.max} step={g.step}
                  format={(v) => fmtHours(lang, v)} label={t(g.label)}
                  decreaseLabel={t('decrease')} increaseLabel={t('increase')} disabled={disabled}
                />
              )}
            </span>
          </li>
        ))}
      </ul>

      <div className="page-actions">
        <Button block onClick={onSave} disabled={disabled}>{t('save')}</Button>
        <FieldError>{profile.error ? t('net_err') : saveError ? t('save_err') : null}</FieldError>
      </div>
    </div>
  );
}

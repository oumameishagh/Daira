/* Settings /settings (brief §22): name, language, goals, default session length, Pause motion, How Daira
   works, Delete my data. Each change saves as soon as it is made. */
import { useEffect, useId, useRef, useState } from 'react';
import { Button, ConfirmSheet, Icon, SegmentedControl, Switch, TextField, useToast } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import { LANG_OPTIONS, useLang } from '../../i18n/index.jsx';
import { deleteUserData, saveName, saveProfile } from '../../firebase/api.js';
import { forgetDevice } from '../../firebase/init.js';
import { PERSON_NAME_MAX, cleanName } from '../../lib/names.js';
import { clearAll, getUser, isMotionPaused, setMotionPaused, setUser } from '../../lib/prefs.js';
import { PATTERN_OPTIONS, cleanGoals } from '../goals.js';
import { useMyName } from '../hooks.js';
import { useProfile } from '../data.js';


/* Name with an Edit button; editing swaps in a field with Save and Cancel (Escape cancels). Focus goes to
   the field, and back to Edit afterwards. */
function NameRow({ t, name, onSave }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const editRef = useRef(null);
  const wasEditing = useRef(false);
  const labelId = useId();

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
    else if (wasEditing.current && editRef.current) editRef.current.focus();
    wasEditing.current = editing;
  }, [editing]);

  function start() {
    setDraft(name);
    setErr(false);
    setEditing(true);
  }

  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const clean = cleanName(draft, PERSON_NAME_MAX);
    if (!clean) { setErr(true); return; }
    if (clean === name) { setEditing(false); return; }
    setBusy(true);
    const ok = await onSave(clean);
    setBusy(false);
    if (ok) setEditing(false);
  }

  if (!editing) {
    return (
      <div className="settings-row">
        <span className="settings-label" id={labelId}>{t('name_label')}</span>
        <span className="settings-end">
          <bdi className="settings-value">{name}</bdi>
          <Button variant="text" size="sm" onClick={start} ref={editRef} aria-describedby={labelId}>{t('edit')}</Button>
        </span>
      </div>
    );
  }
  return (
    <form
      className="settings-row settings-edit" onSubmit={save} noValidate
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); } }}
    >
      <TextField
        label={t('name_label')} value={draft} maxLength={PERSON_NAME_MAX} autoComplete="given-name" ref={inputRef}
        error={err ? t('name_err') : null}
        onChange={(e) => { setDraft(e.target.value); if (err) setErr(false); }}
      />
      <span className="settings-edit-actions">
        <Button type="submit" size="sm" disabled={busy}>{t('save')}</Button>
        <Button variant="secondary" size="sm" onClick={() => setEditing(false)}>{t('cancel')}</Button>
      </span>
    </form>
  );
}

function LinkRow({ href, children }) {
  return (
    <a className="settings-row settings-link" href={href}>
      <span className="settings-label">{children}</span>
      <Icon name="arrow-forward" size={20} className="settings-chevron" />
    </a>
  );
}

function SettingsSection({ title, id, children }) {
  return (
    <section className="settings-section" aria-labelledby={id}>
      <h2 className="section-title" id={id}>{title}</h2>
      <ul className="settings-group">{children}</ul>
    </section>
  );
}

export default function Settings() {
  const t = useT();
  const { lang, setLang } = useLang();
  const toast = useToast();
  const user = getUser();
  const uid = user && user.uid;
  const profile = useProfile(uid);
  const name = useMyName(uid, profile);
  const goals = cleanGoals(profile.data && profile.data.goals);
  const [motionPaused, setMotion] = useState(isMotionPaused);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const failed = () => toast(t('save_err'), 'left');

  async function rename(next) {
    try {
      await saveName(uid, next);
      setUser({ uid, name: next });
      toast(t('saved'), 'focus');
      return true;
    } catch {
      failed();
      return false;
    }
  }

  function changeLang(next) {
    setLang(next);
    saveProfile(uid, { lang: next }).catch(failed);
  }

  function changePattern(pattern) {
    saveProfile(uid, { goals: { ...goals, pattern } }).catch(failed); // the full goals, never a partial map
  }

  function changeMotion(paused) {
    setMotionPaused(paused);
    setMotion(paused);
  }

  async function deleteEverything() {
    setDeleting(true);
    try {
      await deleteUserData(uid);
      await forgetDevice();
      clearAll();
      window.location.replace('/'); // a fresh page: no listener, cache or account left in memory
    } catch {
      setDeleting(false);
      toast(t('net_err'), 'left');
    }
  }

  return (
    <div className="settings">
      <header className="page-head">
        <h1 className="page-title">{t('tab_settings')}</h1>
        <p className="page-sub">{t('settings_intro')}</p>
      </header>

      <div className="settings-layout">
        <SettingsSection title={t('settings_profile')} id="settings-profile">
          <li><NameRow t={t} name={name} onSave={rename} /></li>
          <li className="settings-row">
            <span className="settings-label">{t('language')}</span>
            <SegmentedControl options={LANG_OPTIONS} value={lang} onChange={changeLang} label={t('language')} className="settings-seg" />
          </li>
        </SettingsSection>
        <SettingsSection title={t('settings_focus')} id="settings-focus">
          <li><LinkRow href="/goals?from=settings">{t('set_goals')}</LinkRow></li>
          <li className="settings-row">
            <span className="settings-label">{t('default_session')}</span>
            <SegmentedControl options={PATTERN_OPTIONS} value={goals.pattern} onChange={changePattern} label={t('default_session')} className="settings-seg" disabled={!profile.ready || !!profile.error} />
          </li>
          <li><Switch label={t('pause_motion')} checked={motionPaused} onChange={changeMotion} className="settings-row" /></li>
        </SettingsSection>
        <SettingsSection title={t('settings_privacy')} id="settings-privacy">
          <li className="settings-note">{t('settings_privacy_note')}</li>
          <li><LinkRow href="/how">{t('how')}</LinkRow></li>
          <li>
            <button type="button" className="settings-row settings-link settings-reset" onClick={() => setConfirming(true)}>
              <span className="settings-label">{t('reset')}</span>
            </button>
          </li>
        </SettingsSection>
      </div>

      <footer className="settings-footer">
        <span>{t('version', { v: __APP_VERSION__ })}</span>
        <span>{t('built_for')}</span>
      </footer>

      <ConfirmSheet
        open={confirming} title={t('reset')} text={t('reset_confirm')} busy={deleting}
        confirmLabel={t('reset_action')} cancelLabel={t('cancel')}
        onConfirm={deleteEverything} onCancel={() => { if (!deleting) setConfirming(false); }}
      />
    </div>
  );
}

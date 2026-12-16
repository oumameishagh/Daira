/* Welcome /start: a ring that forms, a name, a language, continue (brief §14). */
import { useId, useRef, useState } from 'react';
import { Button, FormingRing, SegmentedControl, TextField } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import { LANG_OPTIONS, useLang } from '../../i18n/index.jsx';
import { ensureSignedIn } from '../../firebase/init.js';
import { createProfile } from '../../firebase/api.js';
import { PERSON_NAME_MAX, cleanName } from '../../lib/names.js';
import { setUser } from '../../lib/prefs.js';
import { navigate } from '../../router.jsx';

export default function Start() {
  const t = useT();
  const { lang, setLang } = useLang();
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState(false);
  const [netError, setNetError] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const titleId = useId();

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const clean = cleanName(name, PERSON_NAME_MAX);
    if (!clean) {
      setNameError(true);
      if (inputRef.current) inputRef.current.focus();
      return;
    }
    setBusy(true);
    setNetError(false);
    try {
      const user = await ensureSignedIn();
      await createProfile(user.uid, { name: clean, lang });
      setUser({ uid: user.uid, name: clean, lang });
      navigate('/goals');
    } catch {
      setNetError(true);
      setBusy(false);
    }
  }

  return (
    <form className="start" onSubmit={onSubmit} noValidate>
      <FormingRing dots={120} size={80} className="start-ring" />
      <h1 id={titleId} className="page-title">{t('name_q')}</h1>
      <TextField
        ref={inputRef}
        aria-labelledby={titleId}
        value={name}
        onChange={(e) => { setName(e.target.value); if (nameError) setNameError(false); }}
        placeholder="Mariam"
        maxLength={PERSON_NAME_MAX}
        autoComplete="given-name"
        autoFocus
        required
        error={nameError ? t('name_err') : undefined}
      />
      <SegmentedControl options={LANG_OPTIONS} value={lang} onChange={setLang} label={t('language')} block />
      <div className="start-actions">
        <Button type="submit" block disabled={busy}>{t('continue')}</Button>
        {netError ? (
          <p className="dr-field-error" role="alert"><span className="dr-err-dot" aria-hidden="true" />{t('net_err')}</p>
        ) : null}
      </div>
    </form>
  );
}

/* Create or join a circle (brief §17): a bottom sheet with two tabs. Both forms stay mounted, so a name
   typed under "create" is still there after a look at "join". */
import { useEffect, useRef, useState } from 'react';
import { BottomSheet, Button, CodeInput, SegmentedControl, Stepper, TextField, useToast } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';
import { CircleError, createCircle, joinCircle } from '../../firebase/api.js';
import { CIRCLE_NAME_MAX, cleanName } from '../../lib/names.js';
import { getUser } from '../../lib/prefs.js';
import { navigate } from '../../router.jsx';
import { DEFAULT_WEEKLY_GOAL, WEEKLY_GOAL_RANGE } from '../goals.js';
import { shareText } from '../share.js';

const reason = (e) => (e instanceof CircleError ? e.key : 'net_err');

function ErrorLine({ children }) {
  if (!children) return null;
  return <p className="dr-field-error" role="alert"><span className="dr-err-dot" aria-hidden="true" />{children}</p>;
}

function CreateForm({ t, user, hidden, onCreated }) {
  const [name, setName] = useState('');
  const [goal, setGoal] = useState(DEFAULT_WEEKLY_GOAL);
  const [nameErr, setNameErr] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const clean = cleanName(name, CIRCLE_NAME_MAX);
    if (!clean) { setNameErr(true); return; }
    setBusy(true);
    setErr(null);
    try {
      const code = await createCircle(user.uid, { name: clean, weeklyGoal: goal, memberName: user.name });
      onCreated({ code, name: clean });
    } catch (e2) {
      setErr(reason(e2));
      setBusy(false);
    }
  }

  return (
    <form className="sheet-form" onSubmit={submit} noValidate hidden={hidden} aria-busy={busy || undefined}>
      <TextField
        label={t('circle_name')} value={name} maxLength={CIRCLE_NAME_MAX} autoComplete="off"
        error={nameErr ? t('circle_name_err') : null}
        onChange={(e) => { setName(e.target.value); if (nameErr) setNameErr(false); }}
      />
      <div className="sheet-field">
        <span className="dr-field-label" aria-hidden="true">{t('sessions_goal')}</span>
        <Stepper
          value={goal} onChange={setGoal} min={WEEKLY_GOAL_RANGE.min} max={WEEKLY_GOAL_RANGE.max} step={1} label={t('sessions_goal')}
          decreaseLabel={t('decrease')} increaseLabel={t('increase')}
        />
      </div>
      <Button type="submit" block disabled={busy}>{t('create')}</Button>
      <ErrorLine>{err && t(err)}</ErrorLine>
    </form>
  );
}

function JoinForm({ t, user, hidden, onJoined }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await joinCircle(user.uid, code, user.name);
      onJoined(code);
    } catch (e2) {
      setErr(reason(e2));
      setBusy(false);
    }
  }

  return (
    <form className="sheet-form" onSubmit={submit} noValidate hidden={hidden} aria-busy={busy || undefined}>
      <div className="sheet-field">
        <span className="dr-field-label" aria-hidden="true">{t('code_label')}</span>
        <CodeInput
          label={t('code_label')} value={code} error={err ? t(err) : null}
          onChange={(v) => { setCode(v); if (err) setErr(null); }}
        />
      </div>
      <Button type="submit" block disabled={busy}>{t('join_action')}</Button>
    </form>
  );
}

/* After creating: the code large, Share, and a way into the circle. Focus lands on the code so a screen
   reader reads it out. */
function Created({ t, circle, onOpen }) {
  const toast = useToast();
  const codeRef = useRef(null);
  useEffect(() => { if (codeRef.current) codeRef.current.focus({ preventScroll: true }); }, []);

  async function share() {
    const result = await shareText(t('share_text', { code: circle.code }));
    if (result === 'copied') toast(t('copied'), 'focus');
  }

  return (
    <div className="sheet-created">
      <div className="created-code" ref={codeRef} tabIndex={-1}>
        <span className="created-name">{circle.name}</span>
        <span className="dr-field-label">{t('code_label')}</span>
        <bdi className="code-xl" dir="ltr">{circle.code}</bdi>
      </div>
      <div className="dr-sheet-actions">
        <Button block icon="share" onClick={share}>{t('share')}</Button>
        <Button block variant="text" onClick={onOpen}>{t('open_circle')}</Button>
      </div>
    </div>
  );
}

export default function CreateJoinSheet({ tab: firstTab = 'create', onClose }) {
  const t = useT();
  const user = getUser();
  const [tab, setTab] = useState(firstTab);
  const [created, setCreated] = useState(null);
  const formsRef = useRef(null);

  /* First field of the open tab, focused with preventScroll (autoFocus cannot ask for it): the page behind
     the sheet never moves while the sheet is still rising into view. */
  useEffect(() => {
    const field = formsRef.current && formsRef.current.querySelector('form:not([hidden]) input');
    if (field) field.focus({ preventScroll: true });
  }, []);

  function openCircle(code) {
    onClose();
    navigate(`/circle/${code}`);
  }

  if (!user) return null;
  return (
    <BottomSheet label={t('circle_sheet')} onClose={onClose} className="circle-sheet">
      {created ? (
        <Created t={t} circle={created} onOpen={() => openCircle(created.code)} />
      ) : (
        <>
          <SegmentedControl
            block className="sheet-tabs" label={t('circle_sheet')} value={tab} onChange={setTab}
            options={[{ value: 'create', label: t('create') }, { value: 'join', label: t('join') }]}
          />
          <div className="sheet-forms" ref={formsRef}>
            <CreateForm t={t} user={user} hidden={tab !== 'create'} onCreated={setCreated} />
            <JoinForm t={t} user={user} hidden={tab !== 'join'} onJoined={openCircle} />
          </div>
        </>
      )}
    </BottomSheet>
  );
}

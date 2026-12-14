/* How Daira works /how: the idea, and the three web features the app stands on (brief §22). */
import { Button, Icon } from '../../ui/index.js';
import { useT } from '../../i18n/app.js';

const SOURCE_URL = 'https://github.com/oumameishagh/Daira';

/* Each point carries the colour it stands for in the app: live teal, out-of-the-circle grey,
   the wake lock in break amber (the screen stays on for the whole session), balance in the four goals. */
const POINTS = [
  { key: 'how_live', dot: 'is-focus' },
  { key: 'how_visible', dot: 'is-left' },
  { key: 'how_wake', dot: 'is-break' },
  { key: 'how_balance', dot: 'is-balance' },
];

export default function How() {
  const t = useT();
  return (
    <div className="how">
      <a className="icon-link" href="/settings" aria-label={t('back')}><Icon name="arrow-back" /></a>
      <h1 className="page-title">{t('how')}</h1>
      <p className="how-lead">{t('how_idea')}</p>
      <ul className="how-points">
        {POINTS.map((p) => (
          <li key={p.key}>
            <span className={'how-dot ' + p.dot} aria-hidden="true" />
            <p>{t(p.key)}</p>
          </li>
        ))}
      </ul>
      <Button variant="secondary" href={SOURCE_URL} target="_blank" rel="noopener noreferrer">{t('how_source')}</Button>
    </div>
  );
}

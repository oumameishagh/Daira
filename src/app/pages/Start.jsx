/* Placeholder until its issue fills it in. */
import { useT } from '../../i18n/app.js';

export default function Start() {
  const t = useT();
  return <h1 className="page-title">{t('name_q')}</h1>;
}

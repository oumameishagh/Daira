/* Placeholder until its issue fills it in. */
import { useT } from '../../i18n/app.js';

export default function Home() {
  const t = useT();
  return <h1 className="page-title">{t('my_circles')}</h1>;
}

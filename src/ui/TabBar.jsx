/* Home · My week · Settings. 64px + safe area, wood hairline on top, active tab in primary.
   Ported from Daira-Design-System/components/bundle.js. Links with an href are handled by the router. */
import { cx, useControllable } from './helpers.js';
import { Icon } from './Icon.jsx';

const DEFAULT_TABS = [
  { key: 'home', icon: 'home', label: 'Home' },
  { key: 'week', icon: 'chart-donut', label: 'My week' },
  { key: 'settings', icon: 'settings', label: 'Settings' },
];

export function TabBar({ items = DEFAULT_TABS, active, onChange, fixed, label, className }) {
  const [cur, setCur] = useControllable(active, items[0].key, onChange);
  return (
    <nav className={cx('dr-tabbar', fixed && 'is-fixed', className)} aria-label={label}>
      {items.map((it) => {
        const on = it.key === cur;
        return (
          <a
            key={it.key} href={it.href || '#'} className={cx('dr-tab', on && 'is-active')} aria-current={on ? 'page' : undefined}
            onClick={(e) => { if (!it.href) e.preventDefault(); setCur(it.key); }}
          >
            <Icon name={it.icon} size={22} />
            <span className="dr-tab-label">{it.label}</span>
          </a>
        );
      })}
    </nav>
  );
}

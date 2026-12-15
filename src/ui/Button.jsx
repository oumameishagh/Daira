/* The design system's Button, ported from Daira-Design-System/components/bundle.js (same props as
   index.d.ts). Its own module so the landing's chunk carries it without the app's inputs. */
import { cx } from './helpers.js';
import { Icon } from './Icon.jsx';

/* 48px pill button. One `primary` per screen. With `href` it renders a link that looks the same. */
export function Button({ variant = 'primary', size, block, icon, className, children, href, ...rest }) {
  const cls = cx('dr-btn', 'dr-btn-' + variant, size === 'sm' && 'dr-btn-sm', block && 'dr-btn-block', className);
  const inner = (
    <>
      {icon ? <Icon name={icon} size={20} /> : null}
      <span>{children}</span>
    </>
  );
  if (href) return <a href={href} {...rest} className={cls}>{inner}</a>;
  return <button type="button" {...rest} className={cls}>{inner}</button>;
}

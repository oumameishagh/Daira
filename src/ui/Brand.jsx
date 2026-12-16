export function Brand({ className, href = '/', label = 'Daira' }) {
  return (
    <a className={className ? 'brand ' + className : 'brand'} href={href} aria-label={label}>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <rect width="34" height="34" rx="11" fill="var(--forest)" />
        <path d="M17 8a9 9 0 1 1-9 9" fill="none" stroke="var(--mint)" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="17" cy="17" r="3" fill="none" stroke="var(--wood)" strokeWidth="1.3" />
      </svg>
      <span lang="en">Daira</span>
      <span className="brand-ar" lang="ar">دائرة</span>
    </a>
  );
}

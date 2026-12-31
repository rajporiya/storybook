import { Link } from '@tanstack/react-router';

type BrandProps = {
  href?: string;
  tone?: 'dark' | 'light';
};

/** New public-site brand mark + wordmark (separate from the old navbar logo). */
export function Brand({ href = '/home', tone = 'dark' }: BrandProps) {
  return (
    <Link className={`ps-brand ps-brand-${tone}`} to={href} aria-label="StoryBook home">
      <span className="ps-brand-mark" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 7.3C10.2 6 7.8 5.4 4.8 5.5v11.2c3-.1 5.4.5 7.2 1.8 1.8-1.3 4.2-1.9 7.2-1.8V5.5c-3-.1-5.4.5-7.2 1.8Z" />
          <path d="M12 7.3v11.2" />
          <path d="M7.6 9.5c.9-.1 1.7 0 2.5.3M7.6 12.5c.9-.1 1.7 0 2.5.3M16.4 9.5c-.9-.1-1.7 0-2.5.3M16.4 12.5c-.9-.1-1.7 0-2.5.3" strokeWidth="1.3" opacity=".8" />
        </svg>
      </span>
      <span className="ps-brand-name">StoryBook</span>
    </Link>
  );
}

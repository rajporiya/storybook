import { Brand } from './Brand';

const columns = [
  {
    title: 'Product',
    links: [
      { label: 'Home', href: '/home' },
      { label: 'About', href: '/about-us' },
      { label: 'Our Stories', href: '/stories' },
      { label: 'Memory Books', href: '/memory-books' },
      { label: 'Pricing', href: '/pricing' },
    ],
  },
  {
    title: 'Get started',
    links: [
      { label: 'Create an account', href: '/home/signup' },
      { label: 'Log in', href: '/home/login' },
      { label: 'Contact us', href: '/contact' },
      { label: 'Admin', href: '/admin/login' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Terms and Conditions', href: '/terms' },
      { label: 'support@storybook.com', href: 'mailto:support@storybook.com' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="ps-footer">
      <div className="ps-wrap">
        <div className="ps-footer-top">
          <div className="ps-footer-brand">
            <Brand href="/home" tone="light" />
            <p className="ps-footer-tagline">Your family&apos;s greatest stories. Told together.</p>
            <p className="ps-footer-blurb">
              A private space for the people you invite, a public feed for the stories you choose to share, and
              prints made from your family&apos;s photos.
            </p>
            <div className="ps-footer-cta">
              <a className="ps-btn ps-btn-light" href="/home/signup">
                Start for free
              </a>
            </div>
          </div>

          <div className="ps-footer-cols">
            {columns.map((col) => (
              <div className="ps-footer-col" key={col.title}>
                <p className="ps-footer-col-title">{col.title}</p>
                <ul>
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <a className="ps-footer-link" href={link.href}>
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="ps-footer-bottom">
          <span>© 2026 StoryBook. All rights reserved.</span>
          <span>Made for families, everywhere.</span>
        </div>
      </div>
    </footer>
  );
}

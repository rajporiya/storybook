import { FinalCTA } from '../../landing/Sections';
import { PageFaq, PageSection, StaticShell } from './StaticShell';

const plans = [
  {
    name: 'Free',
    price: '₹0',
    period: 'forever',
    featured: false,
    tag: '',
    description: 'Everything a family needs to start saving their stories together.',
    features: [
      '1GB of shared family storage',
      'Unlimited albums, timelines, loved ones and time capsules',
      'Up to 10 photos in every memory',
      'Videos up to 5 minutes',
      '46 ready-made questions and writing help',
      'Unlimited family members',
      'Read and share on Our Stories',
    ],
    ctaLabel: 'Start For Free',
    ctaHref: '/signup',
  },
  {
    name: 'Premium',
    price: '₹399',
    period: 'a month, for the whole family',
    featured: true,
    tag: 'Whole family',
    description: 'More room and longer videos for families saving a lot of memories.',
    features: [
      'Everything in Free',
      '100GB of shared family storage',
      'Videos up to 15 minutes',
      'Files up to 500MB each',
      '10% off Memory Books, canvases and acrylic prints',
      'One plan covers every family member — not per person',
    ],
    ctaLabel: 'Get Premium',
    ctaHref: '/checkout',
  },
];

const prints = [
  {
    tone: 'var(--c2)',
    title: 'Memory Books',
    text: 'A4 landscape hardcovers you design page by page from your family’s photos and words.',
    tiers: [
      { name: 'A Chapter', meta: '24 pages', price: '₹4,499' },
      { name: 'A Story', meta: '36 pages', price: '₹5,499' },
      { name: 'A Legacy', meta: '48 pages', price: '₹6,499' },
    ],
    from: '₹4,499',
    href: '/memory-books',
    cta: 'Explore Memory Books',
  },
  {
    tone: 'var(--c1)',
    title: 'Canvas prints',
    text: 'Family photos on stretched canvas, from a single picture to a six-photo grid.',
    tiers: [
      { name: 'Single', meta: 'one photo', price: 'from ₹9,999' },
      { name: 'Grid', meta: 'up to ten photos', price: 'from ₹9,999' },
    ],
    from: '₹9,999',
    href: '/#heirlooms',
    cta: 'See canvas prints',
  },
  {
    tone: 'var(--c3)',
    title: 'Acrylic prints',
    text: 'A photo printed behind polished acrylic, ready to hang.',
    tiers: [
      { name: 'Solo · Duo · Grid', meta: '1, 2 or 4 photos', price: 'from ₹9,999' },
      { name: 'Sizes', meta: '16×24 · 24×24 · 24×36 in', price: '' },
    ],
    from: '₹9,999',
    href: '/#heirlooms',
    cta: 'See acrylic prints',
  },
];

const pricingFaqs = [
  {
    q: 'Is it really free to start?',
    a: 'Yes. You can start for free with no card needed, and joining a family is free too. The Free plan gives your family 1GB of shared space and unlimited albums, timelines, capsules and loved ones.',
  },
  {
    q: 'Is Premium per person?',
    a: 'No. ₹399 a month covers your whole family — every member, not each person. There is no limit on family members on any plan.',
  },
  {
    q: 'What happens if we move back to the Free plan?',
    a: 'Your memories stay. You can still see everything you’ve built together; the Free plan simply gives your family 1GB of shared space, videos up to 5 minutes and up to 10 photos per memory.',
  },
  {
    q: 'How do we get Premium?',
    a: 'Upgrade securely through checkout with Razorpay. You can pay while creating a new account — you’ll be logged in automatically once the payment succeeds — or log in to your existing account and upgrade your whole family in one step.',
  },
  {
    q: 'How much do Memory Books and prints cost?',
    a: 'Memory Books start at ₹4,499 for 24 pages, ₹5,499 for 36 pages and ₹6,499 for 48 pages. Canvas and acrylic prints start at ₹9,999. Delivery starts at ₹499, and Premium families get 10% off every print.',
  },
  {
    q: 'Do reward codes stack with the Premium discount?',
    a: 'No. Reward codes replace the Premium discount rather than adding to it, and delivery still applies. Codes are single-use and last 7 days.',
  },
];

function Check() {
  return (
    <span className="price-check" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="m5 12 5 5 9-10" />
      </svg>
    </span>
  );
}

export function PricingPage() {
  return (
    <StaticShell
      eyebrow="Pricing"
      documentTitle="Pricing"
      title="One simple price for the whole family."
      lead="Start free, with no card needed. Premium is ₹399 a month for your entire family — not per person."
    >
      <PageSection className="static-section-tight" id="plans">
        <div className="price-grid">
          {plans.map((plan) => (
            <article className={`price-card${plan.featured ? ' is-featured' : ''}`} key={plan.name}>
              <div className="price-card-top">
                <h2 className="price-name">{plan.name}</h2>
                {plan.tag ? <span className="price-tag">{plan.tag}</span> : null}
              </div>
              <div className="price-amount-row">
                <span className="price-amount">{plan.price}</span>
                <span className="price-period">{plan.period}</span>
              </div>
              <p className="price-desc">{plan.description}</p>
              <ul className="price-list">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <a
                className={`anc-btn-primary anc-btn-shadow price-cta${plan.featured ? ' anc-btn-light' : ''}`}
                href={plan.ctaHref}
              >
                {plan.ctaLabel}
                <span className="anc-arrow-tile" aria-hidden="true">
                  →
                </span>
              </a>
            </article>
          ))}
        </div>
        <p className="price-note">
          Prices are in Indian rupees (INR). Premium is billed monthly for the whole family. Joining someone else’s
          family is always free. Questions about a plan? <a href="/contact">Contact us</a>.
        </p>
      </PageSection>

      <PageSection
        id="prints"
        eyebrow="Heirlooms · Print"
        title="Keep it on paper, too."
        lead="Design a Memory Book, a canvas or an acrylic print from the photos in your Library, and we’ll print it and post it to your door."
      >
        <div className="static-grid static-grid-3">
          {prints.map((product) => (
            <article className="static-card print-card" key={product.title} style={{ ['--tone' as string]: product.tone }}>
              <span className="static-card-dot" aria-hidden="true" />
              <h3 className="static-card-title">{product.title}</h3>
              <p className="static-card-text">{product.text}</p>
              <ul className="print-tiers">
                {product.tiers.map((tier) => (
                  <li key={tier.name}>
                    <span>
                      <strong>{tier.name}</strong> {tier.meta}
                    </span>
                    {tier.price ? <strong>{tier.price}</strong> : null}
                  </li>
                ))}
              </ul>
              <p className="print-from">
                From {product.from} <span>plus delivery</span>
              </p>
              <a className="anc-heirloom-more" href={product.href}>
                {product.cta} <span aria-hidden="true">→</span>
              </a>
            </article>
          ))}
        </div>
        <p className="print-fine">
          Delivery starts at ₹499 to 20 countries, including the UK, Ireland, the US, Canada, Australia and New
          Zealand, and usually takes 10 to 14 working days. Premium families get 10% off every print. You can also
          earn family rewards as you save memories: from 10% off at 10 memories up to 50% off at 175, plus a free
          Chapter Memory Book at 100 when two or more of you contribute. Reward codes are single-use and last 7 days.
        </p>
      </PageSection>

      <PageFaq items={pricingFaqs} title="Pricing questions" lead="Straight answers on plans, prints and rewards." />

      <FinalCTA secondaryLabel="Contact us" secondaryHref="/contact" />
    </StaticShell>
  );
}

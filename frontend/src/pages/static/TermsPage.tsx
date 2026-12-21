import { LegalBody } from './LegalBody';
import { StaticShell } from './StaticShell';

const sections = [
  {
    id: 'acceptance',
    title: 'Agreement to these terms',
    content: (
      <>
        <p>
          These Terms and Conditions (“Terms”) govern your use of StoryBook — our website and our iPhone and
          Android apps — and any Memory Books, canvas prints or acrylic prints you order from us.
        </p>
        <p>
          By creating an account, joining a family or using StoryBook, you agree to these Terms and to our{' '}
          <a href="/privacy">Privacy Policy</a>. If you do not agree, please do not use StoryBook.
        </p>
      </>
    ),
  },
  {
    id: 'eligibility',
    title: 'Who can use StoryBook',
    content: (
      <p>
        You must be old enough to enter into a binding contract in your country to create an account. If you invite
        a younger family member to join your family, you confirm that you are their parent or guardian or have
        their parent or guardian’s permission, and you are responsible for their use of StoryBook.
      </p>
    ),
  },
  {
    id: 'accounts',
    title: 'Accounts and family membership',
    content: (
      <>
        <ul>
          <li>Give us accurate information when you create an account and keep it up to date.</li>
          <li>Keep your password safe. You are responsible for what happens under your account.</li>
          <li>
            A family is private. Anyone with your family’s invite link or code can join it, so share it only with
            family.
          </li>
          <li>
            The person who created the family and our administrators manage membership. You can leave a family or
            ask us to remove you at any time.
          </li>
          <li>Don’t share your account with anyone outside your family or try to access another family’s space.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'content',
    title: 'Your content and ownership',
    content: (
      <>
        <p>
          <strong>You keep ownership of everything you add to StoryBook</strong> — your memories, photos, videos,
          voice notes, questions, answers, loved ones, timelines, capsules and comments (“your content”).
        </p>
        <p>
          To run StoryBook for you, you give us a non-exclusive, worldwide licence to store, copy, display and
          process your content only as needed to provide the service: showing it to your family, sending it to
          people you choose to share with, printing books and prints you order, and backing it up.
        </p>
        <p>
          You confirm that you have the rights to the content you add, and that the people in your photos and
          recordings are happy for it to be kept in your family’s private space.
        </p>
      </>
    ),
  },
  {
    id: 'public-stories',
    title: 'Public stories on Our Stories',
    content: (
      <p>
        Our Stories is a public feed. Nothing from your private family space is published there unless someone in
        your family chooses to publish it. Once a story is public, anyone can read, share and comment on it, so
        only publish what you are comfortable sharing with the world. Stories are checked automatically when they
        are published, and we may remove anything that breaks these Terms.
      </p>
    ),
  },
  {
    id: 'acceptable-use',
    title: 'Acceptable use',
    content: (
      <>
        <p>You agree not to:</p>
        <ul>
          <li>break the law or encourage anyone else to break it;</li>
          <li>harass, threaten, bully or abuse other people;</li>
          <li>post content that is hateful, violent, sexually explicit involving minors, or infringes someone else’s rights;</li>
          <li>upload viruses, spam or anything designed to harm StoryBook or other users;</li>
          <li>scrape, copy or reverse engineer StoryBook, or try to bypass its privacy and security features;</li>
          <li>upload someone else’s private information or photos without their permission.</li>
        </ul>
        <p>We may remove content that breaks these rules and suspend accounts that do.</p>
      </>
    ),
  },
  {
    id: 'premium',
    title: 'Premium plan and payment',
    content: (
      <>
        <ul>
          <li>
            <strong>The Free plan</strong> costs nothing and needs no card. It includes 1GB of shared family
            storage, unlimited albums, timelines, loved ones and time capsules, up to 10 photos and 5-minute videos
            per memory, and unlimited family members.
          </li>
          <li>
            <strong>Premium</strong> costs ₹399 a month for your whole family, not per person. It includes 100GB of
            shared family storage, videos up to 15 minutes, files up to 500MB each and 10% off Memory Books,
            canvases and acrylic prints.
          </li>
          <li>
            Premium can be purchased through our secure checkout. It is billed monthly in advance and renews each
            month unless you cancel before the renewal date. To upgrade, change or cancel your plan, email{' '}
            <a href="mailto:support@storybook.com">support@storybook.com</a>.
          </li>
          <li>
            If you move back to the Free plan, your memories stay and you can still see everything you have built.
            New uploads will follow the Free plan limits.
          </li>
          <li>Prices are in Indian rupees (INR) and include applicable taxes unless stated otherwise.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'orders',
    title: 'Memory Books, prints and delivery',
    content: (
      <>
        <ul>
          <li>
            <strong>Memory Books</strong> are A4 landscape hardcovers: A Chapter (24 pages) ₹4,499, A Story (36
            pages) ₹5,499 and A Legacy (48 pages) ₹6,499. Page counts include both covers.
          </li>
          <li>
            <strong>Canvas prints</strong> start at ₹9,999 and <strong>acrylic prints</strong> start at ₹9,999.
          </li>
          <li>
            Delivery starts at ₹499 to 20 countries, including the UK, Ireland, the US, Canada, Australia and New
            Zealand. Standard delivery usually takes 10 to 14 working days.
          </li>
          <li>Premium families get 10% off every print. Delivery still applies.</li>
          <li>
            We may update prices and delivery options from time to time; the price shown at checkout is the one
            that applies to your order.
          </li>
          <li>You are responsible for checking your book or print preview and delivery address before ordering.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'refunds',
    title: 'Refunds, damaged items and rewards',
    content: (
      <>
        <ul>
          <li>
            If a book or print arrives damaged, faulty or different from what you approved, email{' '}
            <a href="mailto:support@storybook.com">support@storybook.com</a> within 14 days of delivery — with
            photos where possible — and we will reprint it or refund it.
          </li>
          <li>
            Because books and prints are made to order from your own photos and words, please check your preview
            carefully. Nothing in these Terms affects your statutory rights as a consumer.
          </li>
          <li>
            <strong>Family rewards:</strong> reward codes are single-use, last 7 days and are used at checkout on the
            website. They replace the Premium discount rather than adding to it, delivery still applies, and they
            cannot be exchanged for cash.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'third-party',
    title: 'Third-party services and AI writing help',
    content: (
      <p>
        StoryBook relies on trusted providers for hosting, storage, email delivery, printing and (when you choose
        to use it) AI writing help. The AI assistant can make mistakes and is a tool to help you write in your own
        voice, not a source of facts — please review anything it suggests before saving it. Your writing is only
        sent to the AI provider when you click an AI action. See our <a href="/privacy">Privacy Policy</a> for more.
      </p>
    ),
  },
  {
    id: 'availability',
    title: 'Availability and changes to the service',
    content: (
      <p>
        We work hard to keep StoryBook available, but we cannot promise it will always be uninterrupted or
        error-free. We may add, change or remove features from time to time. We will give reasonable notice of
        significant changes that affect paid features or your content.
      </p>
    ),
  },
  {
    id: 'termination',
    title: 'Suspension and termination',
    content: (
      <>
        <p>
          You can stop using StoryBook and ask us to delete your account at any time — see{' '}
          <a href="/privacy#delete-account">how to delete your account</a>.
        </p>
        <p>
          We may suspend or close an account if these Terms are seriously or repeatedly broken, or if we are
          required to by law. Where it is reasonable to do so, we will give notice and a chance to export your
          content.
        </p>
      </>
    ),
  },
  {
    id: 'disclaimers',
    title: 'Disclaimers',
    content: (
      <p>
        StoryBook is provided “as is” and “as available”. Stories shared by other people on Our Stories are their
        views, not ours. Nothing in these Terms excludes warranties or rights that cannot be excluded by law.
      </p>
    ),
  },
  {
    id: 'liability',
    title: 'Limitation of liability',
    content: (
      <p>
        To the fullest extent allowed by law, StoryBook is not liable for indirect or consequential losses, or for
        loss of data caused by events outside our reasonable control. Nothing in these Terms limits our liability
        for death or personal injury caused by our negligence, for fraud, or for anything else that cannot be
        limited by law.
      </p>
    ),
  },
  {
    id: 'governing-law',
    title: 'Governing law',
    content: (
      <p>
        These Terms are governed by the laws of England and Wales, and the courts of England and Wales have
        exclusive jurisdiction over any dispute — except that you may also bring a claim in the courts of the
        country where you live.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    content: (
      <p>
        We may update these Terms from time to time. If we make important changes, we will tell you by email or in
        the app before they take effect, and we will update the “Last updated” date on this page. If you keep
        using StoryBook after a change takes effect, you accept the updated Terms.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'How to contact us',
    content: (
      <div className="legal-contact-card">
        Questions about these Terms? Email <strong>support@storybook.com</strong> or use our{' '}
        <a href="/contact">contact page</a>. We usually reply within 2 working days.
      </div>
    ),
  },
];

export function TermsPage() {
  return (
    <StaticShell
      eyebrow="Legal"
      documentTitle="Terms and Conditions"
      title="Terms and Conditions"
      lead="The rules for using StoryBook, your family’s space and our printed books and prints."
      actions={
        <span className="legal-meta">
          <span>
            <strong>Last updated:</strong> 21 December 2026
          </span>
          <span>Applies to the StoryBook website and apps</span>
        </span>
      }
    >
      <LegalBody
        intro={
          <>
            <strong>Please read these Terms carefully.</strong> They explain what you can expect from StoryBook,
            what we expect from you, and how our plans, books and prints work.
          </>
        }
        sections={sections}
      />
    </StaticShell>
  );
}

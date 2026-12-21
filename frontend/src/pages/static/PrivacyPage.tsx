import { LegalBody } from './LegalBody';
import { StaticShell } from './StaticShell';

const sections = [
  {
    id: 'overview',
    title: 'At a glance',
    content: (
      <>
        <div className="legal-callout">
          <p>
            <strong>The short version:</strong> your family’s memories belong to your family. Only the people you
            invite can see them, nothing goes public unless you choose to publish it on Our Stories, and we never
            sell your data or show you ads.
          </p>
        </div>
        <p>
          This policy explains what information StoryBook collects, why we collect it, how we keep it safe and the
          choices you have. It applies to the StoryBook website and apps.
        </p>
      </>
    ),
  },
  {
    id: 'who-we-are',
    title: 'Who we are',
    content: (
      <p>
        StoryBook is the family storytelling service available at this website and in our iPhone and Android apps.
        For the purposes of data protection law, StoryBook is the controller of the personal information described
        in this policy. You can reach us any time at <a href="mailto:support@storybook.com">support@storybook.com</a>.
      </p>
    ),
  },
  {
    id: 'information-we-collect',
    title: 'Information we collect',
    content: (
      <>
        <h3>Information you give us</h3>
        <ul>
          <li>
            <strong>Account details</strong> — your name, email address and password when you create an account or
            join a family.
          </li>
          <li>
            <strong>Family content</strong> — the memories, photos, videos, voice notes, questions, answers, loved
            ones, timelines, capsules and comments that you or your family add.
          </li>
          <li>
            <strong>Orders</strong> — the details needed to design, print and deliver a Memory Book or print,
            including your delivery address.
          </li>
          <li>
            <strong>Messages</strong> — what you send us when you contact support or reply to one of our emails.
          </li>
        </ul>
        <h3>Information we collect automatically</h3>
        <ul>
          <li>
            <strong>Technical data</strong> — such as your IP address, browser type, device type and the pages you
            open, used to keep the service secure and working properly.
          </li>
          <li>
            <strong>Usage data</strong> — such as when you sign in or add a memory, used to provide features like
            notifications and weekly digests.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'how-we-use',
    title: 'How we use your information',
    content: (
      <>
        <ul>
          <li>To create and run your account and your family’s private space.</li>
          <li>To show memories, questions and notifications to the members of your family.</li>
          <li>To send service emails, like invites, password resets, capsule openings and weekly digests you opt in to.</li>
          <li>To print and deliver Memory Books, canvas prints and acrylic prints you order.</li>
          <li>To answer your support requests and keep the service safe and secure.</li>
          <li>To understand how StoryBook is used so we can improve it.</li>
        </ul>
        <p>
          We do not sell your personal information, and we do not use your family’s memories to show you ads.
        </p>
      </>
    ),
  },
  {
    id: 'legal-bases',
    title: 'Our legal bases',
    content: (
      <>
        <p>Where data protection law requires a legal basis, we rely on:</p>
        <ul>
          <li>
            <strong>Contract</strong> — to provide StoryBook to you and your family.
          </li>
          <li>
            <strong>Legitimate interests</strong> — to keep StoryBook safe, prevent abuse and improve the service.
          </li>
          <li>
            <strong>Consent</strong> — for optional things like weekly digest emails or using the AI writing
            assistant. You can withdraw consent at any time.
          </li>
          <li>
            <strong>Legal obligation</strong> — where we must keep records for tax, accounting or legal reasons.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: 'family-privacy',
    title: 'Privacy inside your family',
    content: (
      <>
        <p>
          <strong>Your family space is private.</strong> Only the people you invite into your family can see
          everything in it — memories, photos, videos, voice notes, questions and loved ones. Nobody outside your
          family can open them: not other StoryBook users, not search engines, and not readers of Our Stories.
        </p>
        <p>
          A member can choose to share a single memory by a link. Whoever has the link sees only its title, who
          wrote it and your family’s name — never its words, photos, videos or voice notes — and the link never lets
          anyone join your family. The link works for 30 days, until someone in the family stops sharing it, or
          until the memory is deleted.
        </p>
        <p>
          Anyone with a family invite link can join your family, so only send it to family. The person who created
          the family (and our administrators) can manage who is a member.
        </p>
      </>
    ),
  },
  {
    id: 'our-stories',
    title: 'Public stories on Our Stories',
    content: (
      <p>
        Our Stories is a public feed of stories people choose to publish. Nothing from your private family space
        goes there unless someone in your family chooses to publish it, and stories are checked automatically when
        they are published. Once a story is public, anyone can read it, so please don’t include private details you
        want to keep within your family.
      </p>
    ),
  },
  {
    id: 'photos-videos-voice',
    title: 'Photos, videos and voice notes',
    content: (
      <>
        <p>
          Photos, videos and voice notes are kept in private storage and shown only to your family through links
          that stop working after a short time. A photo only goes public if someone in your family publishes it on
          Our Stories.
        </p>
        <p>
          A member can export or download things from their family space at any time. When a memory or item is
          deleted, it is removed from your family space and our storage, except where we must keep a copy for a
          short period for backup, security or legal reasons.
        </p>
      </>
    ),
  },
  {
    id: 'ai-assistant',
    title: 'AI writing assistant',
    content: (
      <p>
        StoryBook includes optional writing help: improving a draft, suggesting follow-up questions and summarising
        answers into a chapter. Your drafts and answers are only sent to our AI provider when someone clicks one of
        those actions. If you never use the assistant, your writing is never sent to it.
      </p>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing and third parties',
    content: (
      <>
        <p>We share information only with the people and services needed to run StoryBook:</p>
        <ul>
          <li>
            <strong>Service providers</strong> — hosting, database and file storage providers that keep StoryBook
            running under our instructions.
          </li>
          <li>
            <strong>Print and delivery partners</strong> — to make and post the books and prints you order.
          </li>
          <li>
            <strong>Email providers</strong> — to send invites, notifications and emails you ask for.
          </li>
          <li>
            <strong>AI providers</strong> — only when you choose to use the writing assistant, as explained above.
          </li>
          <li>
            <strong>Legal reasons</strong> — if the law requires it, or to protect the safety and rights of our
            users.
          </li>
        </ul>
        <p>We never sell your personal information.</p>
      </>
    ),
  },
  {
    id: 'retention',
    title: 'How long we keep things',
    content: (
      <p>
        We keep your account and family content for as long as your account is open. If you delete your account or
        ask us to close it, we delete your personal information within 30 days, except for records we must keep by
        law (such as order and tax records) and copies held briefly in backups. You can move back to the Free plan
        at any time — your memories stay, and you can still see everything you’ve built.
      </p>
    ),
  },
  {
    id: 'your-rights',
    title: 'Your rights and choices',
    content: (
      <>
        <p>Depending on where you live, you have the right to:</p>
        <ul>
          <li>
            <strong>Access</strong> a copy of the personal information we hold about you.
          </li>
          <li>
            <strong>Correct</strong> information that is wrong or incomplete.
          </li>
          <li>
            <strong>Delete</strong> your account and personal information.
          </li>
          <li>
            <strong>Export</strong> your content in a portable format.
          </li>
          <li>
            <strong>Object or restrict</strong> certain processing, such as marketing emails.
          </li>
          <li>
            <strong>Withdraw consent</strong> at any time where we rely on it.
          </li>
        </ul>
        <div className="legal-callout" id="delete-account">
          <p>
            <strong>Delete your account:</strong> email{' '}
            <a href="mailto:support@storybook.com?subject=Delete%20my%20StoryBook%20account">support@storybook.com</a>{' '}
            from the address on your account with the subject “Delete my account”. We will confirm and delete your
            account and personal information within 30 days.
          </p>
          <p>
            You can also complain to your local data protection authority (in the UK, the Information
            Commissioner’s Office). We’d appreciate the chance to look into it first.
          </p>
        </div>
      </>
    ),
  },
  {
    id: 'cookies',
    title: 'Cookies and similar technologies',
    content: (
      <>
        <p>
          StoryBook uses a small number of essential cookies and browser storage to keep you signed in and to
          remember preferences like whether you have paused the moving photos on our home page. These are needed for
          the service to work and are not used to track you across other websites.
        </p>
        <p>
          We do not use advertising cookies or third-party tracking pixels. If we ever add optional analytics or
          non-essential cookies, we will ask for your permission first, and you will be able to change or withdraw
          it here:
        </p>
        <div className="contact-topics">
          <a className="contact-topic" href="/contact">
            Update my cookie choices
          </a>
        </div>
      </>
    ),
  },
  {
    id: 'children',
    title: 'Children’s privacy',
    content: (
      <p>
        StoryBook is designed for families, and a parent or guardian can invite younger family members to join.
        Accounts must be created by someone old enough to agree to our Terms. If you believe a child has given us
        personal information without a parent or guardian’s consent, email{' '}
        <a href="mailto:support@storybook.com">support@storybook.com</a> and we will remove it.
      </p>
    ),
  },
  {
    id: 'transfers',
    title: 'International transfers',
    content: (
      <p>
        Our providers may store or process information in countries other than your own. Where information is
        transferred internationally, we use appropriate safeguards such as standard contractual clauses so your
        information stays protected.
      </p>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    content: (
      <p>
        We may update this policy from time to time. If we make important changes, we will tell you by email or in
        the app before they take effect, and we will update the “Last updated” date at the top of this page.
      </p>
    ),
  },
  {
    id: 'contact',
    title: 'How to contact us',
    content: (
      <div className="legal-contact-card">
        Questions about privacy? Email <strong>support@storybook.com</strong> or use our{' '}
        <a href="/contact">contact page</a>. We usually reply within 2 working days.
      </div>
    ),
  },
];

export function PrivacyPage() {
  return (
    <StaticShell
      eyebrow="Legal"
      documentTitle="Privacy Policy"
      title="Privacy Policy"
      lead="How StoryBook keeps your family’s memories private, safe and in your control."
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
            <strong>Your family’s memories are private by default.</strong> This policy explains what we collect,
            how we use it, who we share it with and the rights you have over it.
          </>
        }
        sections={sections}
      />
    </StaticShell>
  );
}

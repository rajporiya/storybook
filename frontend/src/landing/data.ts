// Content and media used by the Ancestorii-style landing page.
// Images are the original public assets, served through the reference CDN.

const img = (path: string, w = 640) =>
  `https://www.ancestorii.com/_next/image?url=${encodeURIComponent(path)}&w=${w}&q=75`;

export type HeroCard =
  | { kind: 'photo'; color: string; fg: string; label: string; src: string }
  | { kind: 'quote'; color: string; fg: string; text: string; who: string };

export const heroCards: HeroCard[] = [
  { kind: 'photo', color: '#FF2D87', fg: '#FFFFFF', label: 'Nan with the twins', src: img('/landing/hero-nan-twins.jpg') },
  { kind: 'quote', color: '#2B4BFF', fg: '#FFFFFF', text: 'I knew the moment he asked me to dance.', who: 'Nan, on meeting Grandad' },
  { kind: 'photo', color: '#FF7A1A', fg: '#FFFFFF', label: "Tom's sixth birthday", src: img('/landing/hero-sixth-birthday.jpg') },
  { kind: 'quote', color: '#FF2D87', fg: '#0A0A0F', text: 'You were the loudest baby on the whole ward.', who: 'Mum' },
  { kind: 'photo', color: '#12D3AC', fg: '#FFFFFF', label: 'The Day I Became a Dad', src: img('/landing/hero-became-a-dad.jpg') },
  { kind: 'quote', color: '#0A0A0F', fg: '#FFFFFF', text: 'We had nothing, and we had everything.', who: 'Grandad' },
  { kind: 'photo', color: '#2B4BFF', fg: '#FFFFFF', label: "Sunday dinner at Nan's", src: img('/landing/hero-sunday-dinner.jpg') },
  { kind: 'quote', color: '#FF7A1A', fg: '#0A0A0F', text: 'Always leave the kitchen cleaner than you found it.', who: 'Nan' },
  { kind: 'photo', color: '#FF2D87', fg: '#FFFFFF', label: 'Oma and baby Rose', src: img('/landing/hero-oma-baby-rose.jpg') },
  { kind: 'quote', color: '#12D3AC', fg: '#0A0A0F', text: 'Your dad cried more than you did.', who: 'Mum' },
  { kind: 'photo', color: '#FF7A1A', fg: '#FFFFFF', label: 'The whole family, Easter', src: img('/landing/hero-family-easter.jpg') },
  { kind: 'quote', color: '#2B4BFF', fg: '#FFFFFF', text: 'Never go to bed on an argument.', who: 'Grandma June' },
];

export const featureTiles = [
  { href: '#my-family', color: 'var(--c0)', fg: 'var(--ink)', title: 'My Family', line: 'A private space where everyone you invite shares memories' },
  { href: '#questions', color: 'var(--c1)', fg: '#fff', title: 'Questions', line: '46 ready-made questions to send to Mum, Grandad or anyone' },
  { href: '#albums', color: 'var(--c2)', fg: 'var(--ink)', title: 'Albums and Library', line: 'Albums with the story under each photo, and one shared Library' },
  { href: '#timelines', color: 'var(--c3)', fg: 'var(--ink)', title: 'Timelines and Loved Ones', line: 'A life in order, and a page for each person in it' },
  { href: '#voices', color: 'var(--c1)', fg: '#fff', title: 'Voice notes', line: 'Keep how they sounded, not just how they looked' },
  { href: '#voices', color: 'var(--c0)', fg: 'var(--ink)', title: 'Capsules', line: 'Photos, a letter and voices, sealed until the day you choose' },
  { href: '#stories', color: 'var(--c3)', fg: 'var(--ink)', title: 'Our Stories', line: 'Real family stories, free for anyone to read' },
  { href: '#heirlooms', color: 'var(--c2)', fg: 'var(--ink)', title: 'Memory Books and prints', line: 'Printed from your photos and posted to your door' },
];

export const perspectiveCards = [
  { dot: 'var(--c0)', title: 'Memories in your own words', text: 'Write a moment down with up to 10 photos, a video and a voice note. Videos run up to 5 minutes on Free and 15 minutes on Premium.' },
  { dot: 'var(--c1)', title: 'Hearts, comments and voice replies', text: 'One heart each, threaded comments, and replies you can record instead of typing.' },
  { dot: 'var(--c2)', title: 'Bring everyone in', text: 'Share one invite link on WhatsApp or by text, or send a personal email invite. There’s no limit on family members, on any plan.' },
  { dot: 'var(--c3)', title: 'Know when it happens', text: 'Your phone and the website tell you when someone hearts or comments, adds their side of a memory or joins. Answered questions, new members and a daily round-up of what the family added come by email too.' },
];

export const reviews = [
  {
    color: 'var(--c2)', name: 'Andrea', place: 'Dudley, UK', city: 'Dudley, United Kingdom', dot: 'var(--c2)',
    quote: 'I recently lost my dad, so this book became incredibly special. It captured the essence of him and the life he lived. Our family will treasure it for years to come.',
    src: 'https://www.ancestorii.com/_next/image?url=%2Ftestimonial4.png&w=640&q=75', alt: 'Andrea holding her printed Ancestorii Memory Book about her dad', pos: '50% 40%',
  },
  {
    color: 'var(--c0)', name: 'Alison', place: 'Nevada, US', city: 'Nevada, United States', dot: 'var(--c0)',
    quote: 'I walked past my dad’s room and caught him looking through his memory book again. That’s the third time this week. Ancestorii helped me turn years of photos into something he genuinely treasures.',
    src: 'https://www.ancestorii.com/_next/image?url=%2FTestimonial2.png&w=640&q=75', alt: 'Alison and her dad holding his printed Ancestorii Memory Book', pos: '50% 30%',
  },
  {
    color: 'var(--c1)', name: 'Nicole', place: 'Nampa, US', city: 'Nampa, United States', dot: 'var(--c1)',
    quote: 'In my case, I have external hard drives full of photos I never get to see, but Ancestorii finally gave those memories a place where they can be easily enjoyed and shared.',
    src: 'https://www.ancestorii.com/_next/image?url=%2Ftestimonial1.png&w=640&q=75', alt: 'Looking through a printed Ancestorii Memory Book together', pos: '50% 35%',
  },
];

export const questionRowA = [
  { text: 'Picture Sunday dinner when you were growing up. What was it like?', color: 'var(--c0)', fg: 'var(--ink)' },
  { text: 'Take yourself back to school for a second. What kind of kid were you?', color: 'var(--c1)', fg: '#fff' },
  { text: 'There’s always a song that brings someone straight to mind. Which one, and who?', color: 'var(--c2)', fg: 'var(--ink)' },
  { text: 'Every family came from somewhere before here. Do you know where ours started?', color: 'var(--c3)', fg: 'var(--ink)' },
  { text: 'You never quite forget the first proper job. What was yours?', color: 'var(--c0)', fg: 'var(--ink)' },
  { text: 'Every family’s got something that would completely baffle an outsider. What’s ours?', color: 'var(--c1)', fg: '#fff' },
];

export const questionRowB = [
  { text: 'There’s usually one thing that still makes everyone laugh years later. What happened?', color: 'var(--c2)', fg: 'var(--ink)' },
  { text: 'If you could sit down with yourself at twenty, what would you say?', color: 'var(--c3)', fg: 'var(--ink)' },
  { text: 'There’s usually one love story in a family worth holding onto. Whose is ours?', color: 'var(--c0)', fg: 'var(--ink)' },
  { text: 'Tell us something about this family that would surprise most people.', color: 'var(--c1)', fg: '#fff' },
  { text: 'Most families have a recipe that’s been quietly handed down. Do we have one?', color: 'var(--c2)', fg: 'var(--ink)' },
  { text: 'Before life happened, you had a plan. What did you tell people you wanted to be?', color: 'var(--c3)', fg: 'var(--ink)' },
];

export const chapters = [
  'Growing Up', 'Holidays & Traditions', 'Around the Table', 'Love & Relationships', 'Life Lessons',
  'The Stories We Retell', 'Work & Purpose', 'Adventures & Travel', 'Only You Would Know', 'Music & Hobbies',
];

export const albumFacts = [
  { dot: 'var(--c0)', strong: 'Upload in one go.', text: 'Add a whole batch of photos and videos at once. iPhone photos are converted for you.' },
  { dot: 'var(--c1)', strong: 'A date, written your way.', text: 'Something as loose as ‘Summer 1994’ works.' },
  { dot: 'var(--c2)', strong: 'The story under every photo.', text: 'The family adds what they remember, in writing or as a voice note.' },
  { dot: 'var(--c3)', strong: 'Tag the people in it.', text: 'The album then appears on their Loved Ones page.' },
];

export const timelineItems = [
  { date: 'March 2010', caption: 'She still says she won the snowball fight', color: 'var(--c1)', src: 'https://www.ancestorii.com/_next/image?url=%2Fsnow.jpg&w=640&q=75', alt: 'Dante as a boy in the snow with his little sister' },
  { date: 'July 2010', caption: 'Me, pretending I was too cool to smile', color: 'var(--c0)', src: 'https://www.ancestorii.com/_next/image?url=%2Foutdoor.jpg&w=640&q=75', alt: 'Dante as a boy in a pink shirt and a cap, outdoors among the trees' },
  { date: 'May 2011', caption: 'Me and my mum · The woman behind everything', color: 'var(--c2)', src: 'https://www.ancestorii.com/_next/image?url=%2Ffamily.jpg&w=640&q=75', alt: 'Dante as a boy, sitting on the living room floor with his mum' },
  { date: 'May 2013', caption: 'Me and my sister in the garden · Mum’s favourite photo of us', color: 'var(--c3)', src: 'https://www.ancestorii.com/_next/image?url=%2Fgarden.jpg&w=640&q=75', alt: 'Dante’s little sister on a red toy tractor in the garden' },
];

export const timelineFacts = [
  { dot: 'var(--c0)', strong: 'Moments with dates.', text: 'Each one has a title, a date and a photo or video, and the family can add comments and voice notes as memories come back.' },
  { dot: 'var(--c1)', strong: 'A PDF to keep.', text: 'Download the whole timeline as a PDF, with a photo for each moment.' },
  { dot: 'var(--c2)', strong: 'Unlimited on every plan.', text: 'In the app, or on the website on a laptop or desktop.' },
];

export const lovedChapters = [
  { dot: 'var(--c0)', name: 'Early years', prompt: '“Where were they born?”' },
  { dot: 'var(--c2)', name: 'Important moments', prompt: '“What made them proud?”' },
  { dot: 'var(--c3)', name: 'Special memories', prompt: '“Which memory still makes you smile?”' },
  { dot: 'var(--c1)', name: 'Who they are', prompt: '“What little habits or phrases made them feel like them?”' },
];

export const storiesLead = {
  chip: 'Latest story · Childhood',
  title: 'My 8th birthday',
  excerpt: "I grew up in a big family, where it was never easy to bring everyone's schedules together. Perhaps that's why this memory has stayed so…",
  by: 'By Monica Elena Codrescu · Daughter, sister and wife',
  src: 'https://www.ancestorii.com/_next/image?url=https%3A%2F%2Fwekebqaooixjngznycnm.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fstory-media%2F4a374b57-cf3e-44e4-a8db-d89bb8d5a6f8%2Fa13a98a5-a209-4379-a678-b3d86c32c1c8%2F0-1783030587254.jpeg&w=828&q=75',
};

export const storiesSide = [
  { chip: 'Family', dot: 'var(--c1)', color: 'var(--c1)', title: 'Rest in Peace, Oma.', by: 'By Gülin Langbroek · Sister, Daughter, Actor', src: 'https://www.ancestorii.com/_next/image?url=https%3A%2F%2Fwekebqaooixjngznycnm.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fstory-media%2Ff5a5f00d-e1dc-4c80-9898-341eec35257c%2Fe6236273-88f5-44aa-a475-9b0ad76c02a2%2F0-1781203022697.jpg&w=640&q=75' },
  { chip: 'Family', dot: 'var(--c2)', color: 'var(--c2)', title: 'Where his childhood found its way to our family', by: 'By Sian · Mother of 2', src: 'https://www.ancestorii.com/_next/image?url=https%3A%2F%2Fwekebqaooixjngznycnm.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fstory-media%2F526650d4-3feb-485d-9db5-26eb4583fa65%2F44ff1ade-bb3c-4fde-a8de-a341506006c3%2F0-1780492691461.jpeg&w=640&q=75' },
  { chip: 'Family', dot: 'var(--c3)', color: 'var(--c3)', title: 'A tribute to Grandma June Bug', by: 'By Nicole Zechmann', src: 'https://www.ancestorii.com/_next/image?url=https%3A%2F%2Fwekebqaooixjngznycnm.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fstory-media%2Fbc4517cc-e712-4859-892b-17178eea6428%2F4f52c9e8-88a9-4293-8142-37351dfa7a8a%2F0-1779860194568.jpg&w=640&q=75' },
  { chip: 'Family', dot: 'var(--c0)', color: 'var(--c0)', title: 'The Day I Became a Dad', by: 'By Isaiah Sanders', src: 'https://www.ancestorii.com/_next/image?url=https%3A%2F%2Fwekebqaooixjngznycnm.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fstory-media%2Fa6d20e74-0856-4dac-9eda-1a10385f2bda%2Fa1aa6a29-9cce-4fe9-91b5-eb4e74dce7ef%2F0-1779831691694.jpg&w=640&q=75' },
];

export const storyFacts = [
  { dot: 'var(--c0)', text: 'Free to read, publish, heart, comment and share' },
  { dot: 'var(--c1)', text: 'Up to 10 photos, a video and a voice note in each story' },
  { dot: 'var(--c2)', text: 'Writing help built in: Help me start, Help me go deeper, Help me end it' },
  { dot: 'var(--c3)', text: 'No follower counts, no politics or religion, and stories are checked automatically when they’re published' },
];

export const storyTopics = ['Family', 'Food & Recipes', 'Childhood', 'Love', 'Life Lessons', 'Traditions', 'Travel'];

export const heirloomProducts = [
  {
    panel: 'var(--c2)', panelFg: 'var(--ink)', kind: 'books', sizes: '24 · 36 · 48 pages',
    title: 'Memory Books', text: 'A4 landscape hardcovers you design page by page from your family’s photos and words.',
    tiers: [
      { name: 'A Chapter', pages: '24 pages', price: '£44.99' },
      { name: 'A Story', pages: '36 pages', price: '£54.99' },
      { name: 'A Legacy', pages: '48 pages', price: '£64.99' },
    ],
    points: [
      'Five page layouts, three covers and your own words on the spine',
      'Preview it spread by spread and download a free PDF',
      'Page counts include both covers',
    ],
    price: '£44.99', cta: 'See Memory Books',
  },
  {
    panel: 'var(--c1)', panelFg: '#fff', kind: 'canvas', sizes: '16×36 · 20×32 · 24×72 in',
    title: 'Canvas prints', text: 'Family photos on stretched canvas, from a single picture to a six-photo grid.',
    tiers: [] as { name: string; pages: string; price: string }[],
    points: [
      '16×36, 20×32 or 24×72 inches, landscape or portrait',
      '18 layouts, with up to ten photos on the 24×72, which ships to UK addresses only',
    ],
    price: '£99.99', cta: 'See canvas prints',
  },
  {
    panel: 'var(--c3)', panelFg: 'var(--ink)', kind: 'acrylic', sizes: '16×24 · 24×24 · 24×36 in',
    title: 'Acrylic prints', text: 'A photo printed behind polished acrylic, ready to hang.',
    tiers: [] as { name: string; pages: string; price: string }[],
    points: [
      '16×24, 24×24 or 24×36 inches, portrait, landscape or square',
      'One, two or four photos: Solo, Duo or Grid',
    ],
    price: '£99.99', cta: 'See acrylic prints',
  },
];

export const heirloomFacts = [
  { dot: 'var(--c0)', strong: 'Delivery from £4.99', text: ' to 20 countries, including the UK, Ireland, the US, Canada, Australia and New Zealand. Standard takes 10 to 14 working days, and you can follow it on your Orders page.' },
  { dot: 'var(--c1)', strong: 'Premium families get 10% off', text: ' every print.' },
  { dot: 'var(--c3)', strong: 'Family rewards:', text: ' save memories in the app and earn print discounts, from 10% off at 10 memories to 50% off at 175, plus a free Chapter Memory Book at 100 when two or more of you contribute.' },
];

export const faqs = [
  {
    q: 'Who can see our family’s memories?',
    a: 'Only the people you invite into your family. Everyone in it sees everything in it, and nobody outside it can open your memories: not other Ancestorii users, not search engines and not readers of Our Stories. A member can choose to share one memory by a link from the app. Whoever has the link sees only its title, who wrote it and your family’s name, never its words, photos, videos or voice notes, and the link never lets anyone join your family. The link works for 30 days, until someone in the family stops sharing it, or until the memory is deleted. Nothing goes public unless you choose to publish it on Our Stories.',
  },
  { q: 'Is it free to start?', a: 'Yes. You can start for free with no card needed, and joining a family is free too. The free plan gives your family 1GB of shared space and unlimited albums, timelines, capsules and loved ones. Premium adds more space and longer videos, and one plan covers the whole family, not each person.' },
  { q: 'What do the app and the website each do?', a: 'One account works on both, with the same email and password, and what your family adds in one place is there in the other. My Family is on both, so you can share memories and photos and send questions on either. The app is free on iPhone and Android. You can get Premium on either. The website is also where you redeem rewards and order Memory Books, canvas prints and acrylic prints.' },
  { q: 'How do people join our family?', a: 'Share your family’s invite link on WhatsApp or by text, or send a personal email invite. Anyone with the link can join, so send it to family only. Sending someone a question by link can invite them too, and there’s no limit on family members on any plan.' },
  { q: 'What happens to our photos?', a: 'They’re kept in private storage and shown only to your family, through links that stop working after a short time. A photo only goes public if you publish it on Our Stories. We don’t sell your data or show you ads, and if you move back to the free plan, your memories stay and you can still see everything you’ve built.' },
];

export const footerCols = [
  { dot: 'var(--c0)', title: 'Product', links: ['How It Works', 'All Features', 'Memory Books', 'Canvas Prints', 'Acrylic Prints', 'Pricing', 'Why Ancestorii Exists'] },
  { dot: 'var(--c1)', title: 'Features', links: ['My Family feed', 'Family questions', 'Loved Ones', 'Photo albums', 'Family timeline', 'Time capsules', 'Family library', 'Voice notes', 'Invite family', 'Writing help', 'Our Stories'] },
  { dot: 'var(--c2)', title: 'Compare', links: ['Compare platforms', 'Storyworth alternative', 'Remento alternative', 'Best family memory apps', 'Ancestorii vs Ancestry', 'Ancestorii vs Google Photos', 'Ancestorii vs iCloud Albums', 'Ancestorii vs WhatsApp', 'Ancestorii vs Facebook Groups', 'Ancestorii vs Tinybeans'] },
  { dot: 'var(--c3)', title: 'Discover', links: ['Our Stories', 'Browse by topic', 'What is a digital legacy?', 'What is a living library?', 'Family stories', 'Food and Recipes stories', 'Childhood stories', 'Love stories', 'Life Lessons stories', 'Traditions stories', 'Travel stories'] },
  { dot: 'var(--c0)', title: 'Guides', links: ['All guides', 'Photos and archives', 'Voices and stories', 'Questions to ask', 'Remembrance', 'Time capsules and legacy', 'Gifts and occasions', 'Family history'] },
];

export const appBadges = {
  black: 'https://www.ancestorii.com/badges/black.svg',
  white: 'https://www.ancestorii.com/badges/white.svg',
  google: 'https://www.ancestorii.com/badges/google.svg',
};

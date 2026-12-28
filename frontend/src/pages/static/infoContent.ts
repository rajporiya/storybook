export type InfoCard = { title: string; text: string };
export type InfoLink = { title: string; text: string; href: string };

export type InfoPageContent = {
  eyebrow: string;
  documentTitle?: string;
  title: string;
  lead: string;
  secondaryCta?: { label: string; href: string };
  introEyebrow?: string;
  introTitle: string;
  paragraphs: string[];
  highlightsTitle?: string;
  highlights?: string[];
  cardsEyebrow?: string;
  cardsTitle?: string;
  cards?: InfoCard[];
  linksEyebrow?: string;
  linksTitle?: string;
  links?: InfoLink[];
};

export const INFO_PAGES: Record<string, InfoPageContent> = {
  /* ------------------------------- Product ------------------------------- */

  '/how-it-works': {
    eyebrow: 'How It Works',
    title: 'Three simple steps to your family’s story.',
    lead: 'StoryBook gives your family one private place to save memories in your own words, then turns them into something you can hold.',
    introTitle: 'From a first memory to a family archive.',
    paragraphs: [
      'Start by creating your private family space and inviting the people you love with a single link or a personal email. There is no limit on family members on any plan.',
      'Everyone adds memories in their own words — answering ready-made questions, uploading photos and video, or recording a voice note. Each memory can be hearted and commented on by the whole family.',
      'When you are ready, turn your favourite memories into a printed Memory Book, canvas print or acrylic print and have it delivered to your door.',
    ],
    highlights: [
      'Free to start with 1 GB of shared family space',
      '46 ready-made questions to get everyone talking',
      'Writing help for starting, going deeper and ending a story',
      'Memory Books and prints delivered to 20 countries',
    ],
    cardsTitle: 'What happens at each step',
    cards: [
      {
        title: '01 · Create your family',
        text: 'Name your family library, share one invite link on WhatsApp or send a personal email, and your private space is ready.',
      },
      {
        title: '02 · Save the stories',
        text: 'Write a memory, answer a question, add photos and video, or reply with a voice note. Everyone can add their side of the story.',
      },
      {
        title: '03 · Keep it forever',
        text: 'Read it all in your family feed, download a PDF timeline, or order a Memory Book or print to pass down.',
      },
    ],
    linksTitle: 'Go deeper',
    links: [
      { title: 'All features', text: 'See everything your family can do in StoryBook.', href: '/features' },
      { title: 'Memory Books', text: 'A4 landscape hardcovers designed page by page.', href: '/memory-books' },
      { title: 'Pricing', text: 'Start free and upgrade the whole family to Premium.', href: '/pricing' },
    ],
  },

  '/features': {
    eyebrow: 'All Features',
    title: 'Everything your family needs to remember together.',
    lead: 'One private space for memories, questions, photos, timelines, capsules, loved ones and voice notes — on the web and in the app.',
    introTitle: 'Built for the whole family, not just one person.',
    paragraphs: [
      'Every family member can add memories, ask and answer questions, upload photos and videos, and reply with a voice note. You control who joins your family, and nothing goes public unless you choose to publish it on Our Stories.',
      'The free plan includes unlimited albums, timelines, capsules, loved ones and family members, plus 1 GB of shared storage. Premium adds 100 GB of shared storage, longer videos and larger files for one monthly price covering everyone.',
    ],
    highlights: [
      'Private by default — only people you invite can see your memories',
      'Available on the web app and on iPhone and Android',
      'Unlimited family members on every plan',
      'Writing help and AI-assisted questions built in',
    ],
    linksEyebrow: 'Features',
    linksTitle: 'Explore every feature',
    links: [
      { title: 'My Family feed', text: 'A private feed of memories shared by everyone you invite.', href: '/features/my-family' },
      { title: 'Family questions', text: '46 ready-made questions to send to parents, grandparents and cousins.', href: '/features/family-questions' },
      { title: 'Loved Ones', text: 'A dedicated page for each person in your family’s story.', href: '/features/loved-ones' },
      { title: 'Photo albums', text: 'Albums with dates, stories and tagged people under every photo.', href: '/features/photo-albums' },
      { title: 'Family timeline', text: 'A life in order, with a PDF you can keep forever.', href: '/features/family-timeline' },
      { title: 'Time capsules', text: 'Seal photos, letters and voice notes until a date you choose.', href: '/features/time-capsules' },
      { title: 'Family library', text: 'One shared place for every photo, video and voice note.', href: '/features/family-library' },
      { title: 'Voice notes', text: 'Keep how they sounded, not just how they looked.', href: '/features/voice-notes' },
      { title: 'Invite family', text: 'One link on WhatsApp or a personal email invite.', href: '/features/invite-family' },
      { title: 'Writing help', text: 'Gentle prompts to help you start, go deeper and end your story.', href: '/features/writing-help' },
      { title: 'Our Stories', text: 'Real family stories, free for anyone to read.', href: '/stories' },
    ],
  },

  '/canvas-prints': {
    eyebrow: 'Canvas Prints',
    title: 'Family photos on stretched canvas, ready to hang.',
    lead: 'Turn one favourite picture or a six-photo grid into a canvas print made from your family’s photos.',
    introEyebrow: 'Prints',
    introTitle: 'Made from your photos, posted to your door.',
    paragraphs: [
      'Choose from 16×36, 20×32 or 24×72 inch canvases in landscape or portrait, with 18 layouts ranging from a single photo to a ten-photo grid.',
      'Canvas prints are produced on stretched canvas and shipped to 20 countries. Standard delivery takes 10 to 14 working days and you can follow every order from your Orders page.',
    ],
    highlights: [
      '16×36, 20×32 and 24×72 inch sizes',
      '18 layouts, from one photo to ten photos',
      'Premium families get 10% off every print',
      'Delivery from ₹499 to 20 countries',
    ],
    cardsTitle: 'Why canvas',
    cards: [
      { title: 'One photo or a grid', text: 'Start with a single favourite moment or build a six-photo collage that tells a bigger story.' },
      { title: 'Ready to hang', text: 'Every canvas arrives stretched and ready to put on the wall.' },
      { title: 'Tracked delivery', text: 'Follow your order from the moment it is printed to the day it reaches your door.' },
    ],
    secondaryCta: { label: 'See Memory Books', href: '/memory-books' },
  },

  '/acrylic-prints': {
    eyebrow: 'Acrylic Prints',
    title: 'A photo printed behind polished acrylic.',
    lead: 'Give a favourite family photo a gallery finish with an acrylic print made to be displayed for years.',
    introEyebrow: 'Prints',
    introTitle: 'A modern finish for a timeless picture.',
    paragraphs: [
      'Acrylic prints come in 16×24, 24×24 and 24×36 inches in portrait, landscape or square. Choose Solo, Duo or Grid layouts for one, two or four photos.',
      'Every print is made to order, ships to 20 countries, and Premium families save 10% on every order.',
    ],
    highlights: [
      '16×24, 24×24 and 24×36 inch sizes',
      'Solo, Duo or Grid layouts for one to four photos',
      'Premium families get 10% off',
      'Delivery from ₹499 to 20 countries',
    ],
    cardsTitle: 'Why acrylic',
    cards: [
      { title: 'Polished finish', text: 'Your photo sits behind clear acrylic for depth and shine.' },
      { title: 'Flexible layouts', text: 'Pick a single portrait, a pair or a four-photo grid.' },
      { title: 'Built to last', text: 'A lasting way to keep a family favourite on display.' },
    ],
    secondaryCta: { label: 'See canvas prints', href: '/canvas-prints' },
  },

  /* ------------------------------ Features ------------------------------- */

  '/features/my-family': {
    eyebrow: 'My Family feed',
    title: 'A private feed for the memories only your family shares.',
    lead: 'Everyone you invite sees the same family feed, where memories arrive with photos, video and voice notes.',
    introTitle: 'One place for everyone’s side of the story.',
    paragraphs: [
      'Post a memory with up to 10 photos, a video and a voice note. Each member can heart it once, join threaded comments and add their own recollection of the same day.',
      'Only the people you invite into your family can open your memories. Nothing appears publicly unless you choose to share it.',
    ],
    highlights: [
      'Hearts, threaded comments and voice replies',
      'Up to 10 photos and a video per memory',
      'Notifications when someone adds to your story',
      'Private to the family you invite',
    ],
  },

  '/features/family-questions': {
    eyebrow: 'Family questions',
    title: '46 questions that get every generation talking.',
    lead: 'Send ready-made prompts to Mum, Dad, Grandad or anyone in the family and keep their answers in one place.',
    introTitle: 'The easiest way to start a family story.',
    paragraphs: [
      'Choose from 46 thoughtful questions across ten chapters such as Growing Up, Holidays & Traditions, Around the Table and Life Lessons.',
      'Answers stay in your family space, can include photos or voice notes, and can be revisited by everyone for years to come.',
    ],
    highlights: [
      '46 ready-made questions across 10 chapters',
      'Send questions by link or personal invite',
      'Answers saved as memories with photos and voice notes',
      'Writing help available when someone gets stuck',
    ],
  },

  '/features/loved-ones': {
    eyebrow: 'Loved Ones',
    title: 'A page for every person in your family’s story.',
    lead: 'Keep each person’s memories, photos and chapters together on a page dedicated to them.',
    introTitle: 'Their life, gathered in one place.',
    paragraphs: [
      'Loved Ones pages collect everything tagged to a person — early years, important moments, special memories and the little habits that made them feel like them.',
      'Tag people in photos and albums, and those pictures appear on their Loved Ones page automatically.',
    ],
    highlights: [
      'A page for each family member or ancestor',
      'Guided chapters with prompts',
      'Photos automatically appear when people are tagged',
      'A place to remember and celebrate someone',
    ],
  },

  '/features/photo-albums': {
    eyebrow: 'Photo albums',
    title: 'Albums with the story under every photo.',
    lead: 'Upload a whole batch of photos, add a date in your own words, and let the family tell the story beneath them.',
    introTitle: 'Photos mean more with the story behind them.',
    paragraphs: [
      'Add a batch of photos and videos at once — iPhone photos are converted for you. Dates can be as exact or as loose as you like, from a day to “Summer 1994”.',
      'The family can comment and add voice notes under each album, and tagged people appear on their Loved Ones page.',
    ],
    highlights: [
      'Batch upload with automatic photo conversion',
      'Flexible dates in your own words',
      'Stories and voice notes under every album',
      'Tag family members to link albums to Loved Ones',
    ],
  },

  '/features/family-timeline': {
    eyebrow: 'Family timeline',
    title: 'A life in order, with a PDF you can keep.',
    lead: 'See your family’s story as a timeline of moments, dates and photos that you can download as a PDF.',
    introTitle: 'Every moment in its place.',
    paragraphs: [
      'Add a title, a date and a photo or video to each moment, then read them in order on a shared family timeline.',
      'Download the whole timeline as a PDF with a photo for each moment. Timelines are unlimited on every plan.',
    ],
    highlights: [
      'Moments with dates, photos and videos',
      'Comments and voice notes on every entry',
      'Download the whole timeline as a PDF',
      'Unlimited on the free plan',
    ],
  },

  '/features/time-capsules': {
    eyebrow: 'Time capsules',
    title: 'Seal a memory until the day you choose.',
    lead: 'Put photos, a letter and voice notes together in a time capsule and open it on a date that matters.',
    introTitle: 'A letter to the future.',
    paragraphs: [
      'Time capsules keep a bundle of memories sealed until the date you choose — a birthday, an anniversary or a milestone years away.',
      'When the day arrives, everyone in the family can open it together.',
    ],
    highlights: [
      'Choose the exact date a capsule opens',
      'Include photos, letters and voice notes',
      'See what is waiting for future dates',
      'Unlimited capsules on every plan',
    ],
  },

  '/features/family-library': {
    eyebrow: 'Family library',
    title: 'One shared library for every photo and video.',
    lead: 'Every photo, video and voice note your family adds lives in one shared library you can organise together.',
    introTitle: 'Shared storage that stays private.',
    paragraphs: [
      'The free plan includes 1 GB of shared family storage. Premium raises that to 100 GB for the whole family with one monthly plan.',
      'Files are stored privately and shared only with your family through links that stop working after a short time.',
    ],
    highlights: [
      '1 GB free, 100 GB with Premium',
      'Shared by every family member',
      'Private storage with no ads or data selling',
      'Videos up to 5 minutes free, 15 minutes Premium',
    ],
  },

  '/features/voice-notes': {
    eyebrow: 'Voice notes',
    title: 'Keep how they sounded, not just how they looked.',
    lead: 'Record a voice note to go with any memory, album or comment, and reply to family in your own voice.',
    introTitle: 'The sound of the people you love.',
    paragraphs: [
      'A written story tells you what happened. A voice note lets you hear the laugh, the accent and the turns of phrase you never want to forget.',
      'Voice notes can be attached to memories, albums and comments, or used as replies instead of typing.',
    ],
    highlights: [
      'Voice notes on memories and albums',
      'Record voice replies to comments',
      'Works on the web and in the mobile app',
      'Kept private in your family space',
    ],
  },

  '/features/invite-family': {
    eyebrow: 'Invite family',
    title: 'Bring everyone in with one link.',
    lead: 'Share one invite link on WhatsApp or by text, or send a personal email invite — there is no limit on family members.',
    introTitle: 'The more voices, the fuller the story.',
    paragraphs: [
      'Anyone with your invite link can join, so send it only to family. You can also send a personal email invite to specific people.',
      'Sending someone a question by link can invite them too. Every plan includes unlimited family members.',
    ],
    highlights: [
      'One shareable link for WhatsApp or text',
      'Personal email invites',
      'Unlimited members on every plan',
      'You control who is in your family',
    ],
  },

  '/features/writing-help': {
    eyebrow: 'Writing help',
    title: 'Gentle help when the blank page feels hard.',
    lead: 'Built-in writing prompts and AI-assisted help to start a memory, go deeper or find the right ending.',
    introTitle: 'Your memories, in your own words.',
    paragraphs: [
      'Use Help me start, Help me go deeper and Help me end it whenever you want a nudge. StoryBook suggests directions without putting words in your mouth.',
      'Your text is only sent to the AI provider when you choose to use a writing help action, and your memories stay private to your family.',
    ],
    highlights: [
      'Help me start a memory',
      'Help me go deeper with details',
      'Help me find an ending',
      'Optional — write freely without it',
    ],
  },

  /* ------------------------------- Compare ------------------------------- */

  '/compare': {
    eyebrow: 'Compare platforms',
    title: 'How StoryBook compares to other family memory tools.',
    lead: 'A private family feed, printed books and prints, time capsules and voice notes — see where StoryBook fits for your family.',
    introTitle: 'The right tool depends on what you want to keep.',
    paragraphs: [
      'Some services focus on printed Q&A books, others on cloud photo storage or private family sharing. StoryBook brings those ideas together: the whole family contributes memories, questions, photos and voices in one private place, and you can turn them into printed books and prints.',
      'Compare StoryBook with the alternatives families ask about most.',
    ],
    linksEyebrow: 'Compare',
    linksTitle: 'Choose a comparison',
    links: [
      { title: 'Storyworth alternative', text: 'One question at a time, printed at the end — compared with a whole-family StoryBook.', href: '/compare/storyworth-alternative' },
      { title: 'Remento alternative', text: 'Recorded stories and keepsake books compared with StoryBook.', href: '/compare/remento-alternative' },
      { title: 'Best family memory apps', text: 'What to look for in an app that keeps your family’s stories.', href: '/compare/best-family-memory-apps' },
      { title: 'StoryBook vs Ancestry', text: 'Stories and memories compared with genealogy research.', href: '/compare/vs-ancestry' },
      { title: 'StoryBook vs Google Photos', text: 'Shared memories with context compared with photo storage.', href: '/compare/vs-google-photos' },
      { title: 'StoryBook vs iCloud Albums', text: 'Private family storytelling compared with shared Apple albums.', href: '/compare/vs-icloud-albums' },
      { title: 'StoryBook vs WhatsApp', text: 'Stories that stay findable compared with fast-moving group chats.', href: '/compare/vs-whatsapp' },
      { title: 'StoryBook vs Facebook Groups', text: 'A private family space with no ads compared with social groups.', href: '/compare/vs-facebook-groups' },
      { title: 'StoryBook vs Tinybeans', text: 'A whole-family memory library compared with a child-focused journal.', href: '/compare/vs-tinybeans' },
    ],
  },

  '/compare/storyworth-alternative': {
    eyebrow: 'Storyworth alternative',
    title: 'Storyworth sends questions. StoryBook brings the whole family in.',
    lead: 'Both help you save family stories in a printed book — StoryBook adds a private family feed, photos, voice notes, time capsules and prints.',
    introTitle: 'Questions for one person, or stories from everyone.',
    paragraphs: [
      'Storyworth is built around a weekly question answered by one person and printed as a book at the end of the year. That works well for a single memoir, but the rest of the family mostly waits on the sidelines.',
      'StoryBook lets every member add memories, answer questions, upload photos and leave voice notes at their own pace — then you can design a Memory Book page by page whenever you are ready.',
    ],
    highlights: [
      'Every family member can contribute, not just one author',
      '46 ready-made questions across 10 chapters',
      'Photos, video, voice notes and time capsules included',
      'Free to start with unlimited family members',
    ],
    cardsTitle: 'Where StoryBook is different',
    cards: [
      { title: 'Whole-family feed', text: 'Memories from everyone appear in one private feed with hearts and comments.' },
      { title: 'More than text', text: 'Add photos, video and voice notes to every answer.' },
      { title: 'Print on your schedule', text: 'Design a Memory Book whenever you like, with a free PDF preview.' },
    ],
  },

  '/compare/remento-alternative': {
    eyebrow: 'Remento alternative',
    title: 'A keepsake story, with room for the whole family.',
    lead: 'Remento turns recorded stories into a printed book. StoryBook gives your family a private home for stories, photos and voices and prints them when you choose.',
    introTitle: 'Stories in every form, kept in one place.',
    paragraphs: [
      'Recording a parent or grandparent telling their story is a wonderful way to preserve their voice. StoryBook is built around the same idea, with voice notes, written memories and photos shared by every generation.',
      'Unlike a one-off book project, StoryBook grows with your family — new memories, comments and questions keep arriving year after year.',
    ],
    highlights: [
      'Record voice notes alongside written memories',
      'Everyone in the family can add their side',
      'Unlimited memories and questions, no yearly deadline',
      'Turn favourites into Memory Books and prints',
    ],
  },

  '/compare/best-family-memory-apps': {
    eyebrow: 'Best family memory apps',
    title: 'What makes a family memory app worth using.',
    lead: 'A checklist for choosing where your family keeps the stories, photos and voices that matter most.',
    introTitle: 'Privacy, participation and permanence.',
    paragraphs: [
      'The best app for your family is the one everyone will actually use. It should feel simple for grandparents, keep everything private by default, and make it easy to turn memories into something you can hold.',
      'Look for flexible questions, photo and voice support, unlimited family members, and a clear way to export or print what you have built.',
    ],
    highlights: [
      'Private by default — no public feed unless you choose it',
      'Simple enough for every generation',
      'Photos, videos and voice notes in one place',
      'Ways to print or keep a PDF copy',
    ],
    cardsTitle: 'Why StoryBook fits the list',
    cards: [
      { title: 'One private family space', text: 'Only people you invite can open your family’s memories.' },
      { title: 'Every format welcome', text: 'Words, photos, video and voice notes all live together.' },
      { title: 'Made to be held', text: 'Memory Books, canvas and acrylic prints when you want something physical.' },
    ],
  },

  '/compare/vs-ancestry': {
    eyebrow: 'StoryBook vs Ancestry',
    title: 'Family memories vs family history research.',
    lead: 'Ancestry helps you trace the family tree. StoryBook helps you keep the stories, voices and photos of the people alive today.',
    introTitle: 'Two different kinds of family history.',
    paragraphs: [
      'Ancestry is built for genealogy: records, DNA matches and building a family tree across generations. It is a research tool, not primarily a place for Aunty’s voice note or a photo album from last summer.',
      'StoryBook focuses on lived memories — questions, stories, photos and voices your family adds themselves, kept privately and turned into books and prints if you want them.',
    ],
    highlights: [
      'Designed for memories, not record matching',
      'Grandparents and children can use it easily',
      'Private family space with no ads',
      'Printed books and prints available',
    ],
  },

  '/compare/vs-google-photos': {
    eyebrow: 'StoryBook vs Google Photos',
    title: 'Photos with stories, not just photos in storage.',
    lead: 'Google Photos is excellent cloud storage. StoryBook keeps the stories, the people and the dates right alongside the pictures.',
    introTitle: 'Storage remembers files. StoryBook remembers why.',
    paragraphs: [
      'Google Photos collects and backs up huge libraries of pictures, but the caption under a photo rarely says who was there, what happened or how it felt.',
      'StoryBook puts albums, memories, dates, comments and voice notes together in a private family feed, and lets you print the best of them as books and prints.',
    ],
    highlights: [
      'Stories and voice notes attached to albums',
      'Tag people to build Loved Ones pages',
      'Timeline and time capsules for dates that matter',
      'Print Memory Books and canvases when ready',
    ],
  },

  '/compare/vs-icloud-albums': {
    eyebrow: 'StoryBook vs iCloud Albums',
    title: 'Shared albums, with the family story attached.',
    lead: 'iCloud shared albums are handy for Apple families. StoryBook works across devices and keeps the words and voices too.',
    introTitle: 'More than a shared folder of photos.',
    paragraphs: [
      'iCloud shared albums make it easy to share pictures inside Apple’s ecosystem, but they are not built for questions, voice notes, time capsules or printed keepsakes.',
      'StoryBook works on the web, iPhone and Android, so every branch of the family can join from whatever device they already own.',
    ],
    highlights: [
      'Works on iPhone, Android and the web',
      'Memories, questions and voice notes alongside photos',
      'Loved Ones pages and shared timelines',
      'Printed Memory Books and prints',
    ],
  },

  '/compare/vs-whatsapp': {
    eyebrow: 'StoryBook vs WhatsApp',
    title: 'Stories that stay findable, not lost in chat.',
    lead: 'WhatsApp is great for quick messages. StoryBook keeps the stories and photos organised and easy to revisit.',
    introTitle: 'A family archive instead of a scrolling chat.',
    paragraphs: [
      'Old family photos and stories often disappear up a busy WhatsApp group. There is no easy timeline, no Loved Ones pages and no printed book at the end.',
      'StoryBook gives every memory a permanent place, with albums, timelines, questions and comments the whole family can find later.',
    ],
    highlights: [
      'Every memory easy to find again',
      'Albums, timestamps and Loved Ones pages',
      'Share one invite link on WhatsApp to bring family in',
      'Turn memories into books and prints',
    ],
  },

  '/compare/vs-facebook-groups': {
    eyebrow: 'StoryBook vs Facebook Groups',
    title: 'A private family space with no ads or algorithms.',
    lead: 'Facebook Groups are public by design and full of distractions. StoryBook is private and built only for your family.',
    introTitle: 'Your memories are not content for an ad platform.',
    paragraphs: [
      'A Facebook group can be convenient for sharing updates, but your photos and stories sit next to ads, suggested posts and a feed controlled by an algorithm.',
      'StoryBook hides your memories from everyone outside your family, never shows ads, and orders everything around the people and stories you add.',
    ],
    highlights: [
      'Private by default — no ads, no public feed',
      'No algorithms deciding what you see',
      'Timeline, albums, questions and capsules',
      'Export to PDFs, books and prints',
    ],
  },

  '/compare/vs-tinybeans': {
    eyebrow: 'StoryBook vs Tinybeans',
    title: 'A whole-family story, not just the early years.',
    lead: 'Tinybeans is a lovely diary for young children. StoryBook grows with the whole family — parents, grandparents, cousins and ancestors.',
    introTitle: 'From first steps to family history.',
    paragraphs: [
      'Tinybeans centres on a child’s daily journal. StoryBook is built for every generation: 46 questions to ask grandparents, Loved Ones pages, timelines, time capsules and voice notes.',
      'When you want something permanent, StoryBook turns your memories into printed Memory Books, canvas prints and acrylic prints.',
    ],
    highlights: [
      'For every generation, not only children',
      'Questions, Loved Ones pages and time capsules',
      'Voice notes to keep how people sounded',
      'Print books and wall art from your memories',
    ],
  },

  /* ------------------------------- Discover ------------------------------ */

  '/discover/digital-legacy': {
    eyebrow: 'What is a digital legacy?',
    title: 'The stories, photos and voices you leave behind online.',
    lead: 'A digital legacy is more than a cloud drive full of files — it is the record of who you were, in your own words.',
    introTitle: 'Making your memories findable for the next generation.',
    paragraphs: [
      'Most families store thousands of photos and videos on phones, hard drives and group chats, but very little context about who is in them or what happened that day. A thoughtful digital legacy keeps the story with the picture and the voice with the words.',
      'StoryBook helps you build that legacy while everyone is still here: answer questions, record voice notes, save memories and share them privately with the family.',
    ],
    highlights: [
      'Words, photos, videos and voice in one place',
      'Private to the family you invite',
      'Time capsules for future dates',
      'Printed copies available whenever you want them',
    ],
  },

  '/discover/living-library': {
    eyebrow: 'What is a living library?',
    title: 'A family archive that keeps growing.',
    lead: 'A living library is a shared place where new memories are added all the time — not a box that is packed away and forgotten.',
    introTitle: 'A library everyone in the family can add to.',
    paragraphs: [
      'Unlike a scrapbook that is finished once and put on a shelf, a living library grows whenever someone remembers something, finds an old photo or answers a new question.',
      'In StoryBook the family feed, albums, timelines, time capsules and Loved Ones pages all add up to one living library — private to your family and available on every device.',
    ],
    highlights: [
      'New memories added at any time',
      'Organised by people, dates and albums',
      'Voice notes and replies keep the conversation going',
      'Always private unless you publish to Our Stories',
    ],
  },

  /* -------------------------------- Guides ------------------------------- */

  '/guides': {
    eyebrow: 'All guides',
    title: 'Practical guides for saving your family’s stories.',
    lead: 'Ideas for photos, interviews, remembrance, gifts and family history — whether you use StoryBook or simply want to start.',
    introTitle: 'Where would you like to begin?',
    paragraphs: [
      'You do not need a perfect plan to start recording your family’s history. A few good questions, a box of old photos and a little curiosity are enough to begin.',
      'Browse our guides for practical steps, conversation starters and ideas for keeping memories safe.',
    ],
    linksEyebrow: 'Guides',
    linksTitle: 'Browse the guides',
    links: [
      { title: 'Photos and archives', text: 'How to organise old photos, albums and family collections.', href: '/guides/photos-and-archives' },
      { title: 'Voices and stories', text: 'Tips for recording family voices and telling stories well.', href: '/guides/voices-and-stories' },
      { title: 'Questions to ask', text: 'Conversation starters for parents and grandparents.', href: '/guides/questions-to-ask' },
      { title: 'Remembrance', text: 'Ways to remember and celebrate someone special.', href: '/guides/remembrance' },
      { title: 'Time capsules and legacy', text: 'Save a message for a future date or generation.', href: '/guides/time-capsules-and-legacy' },
      { title: 'Gifts and occasions', text: 'Turn family memories into meaningful gifts.', href: '/guides/gifts-and-occasions' },
      { title: 'Family history', text: 'Simple steps to begin researching your family tree.', href: '/guides/family-history' },
    ],
  },

  '/guides/photos-and-archives': {
    eyebrow: 'Photos and archives',
    title: 'How to bring old family photos back into the story.',
    lead: 'Sort the shoeboxes and camera rolls step by step, and save the people and stories behind each picture.',
    introTitle: 'Start with one box or one album.',
    paragraphs: [
      'Choose a manageable batch — one album, one envelope or one decade of photos. Sort by date or by person, and scan or photograph the prints you want to keep digitally.',
      'As you go, add a few words about who is in the picture, where it was taken and what you remember about the day. Even one sentence makes a photo findable later.',
    ],
    highlights: [
      'Work in small batches rather than everything at once',
      'Note names, places and approximate dates',
      'Ask relatives to add their memories to each photo',
      'Store copies in a shared family library',
    ],
  },

  '/guides/voices-and-stories': {
    eyebrow: 'Voices and stories',
    title: 'Record the voices you never want to forget.',
    lead: 'Simple ways to capture family stories and the way people really speak.',
    introTitle: 'A recording does not need to be perfect.',
    paragraphs: [
      'Use your phone to record a short conversation over tea, or ask one question at a time and save the answers as voice notes. Quiet rooms and natural conversation work better than a formal interview.',
      'StoryBook lets you attach voice notes to memories, albums and comments, so the sound of someone’s laugh is kept right next to the story.',
    ],
    highlights: [
      'Ask one open question at a time',
      'Save short clips rather than one long recording',
      'Add a photo to go with the voice note',
      'Share privately with the family',
    ],
  },

  '/guides/questions-to-ask': {
    eyebrow: 'Questions to ask',
    title: 'Conversation starters for parents and grandparents.',
    lead: 'Good questions open doors without feeling like an interrogation. Start with childhood, work, food and songs.',
    introTitle: 'Ask about everyday life, not just big events.',
    paragraphs: [
      'Questions such as “Picture Sunday dinner when you were growing up. What was it like?” or “There is always a song that brings someone to mind. Which one, and who?” bring back vivid details.',
      'Use StoryBook’s 46 ready-made questions to send one at a time, and let people answer in writing or with a voice note.',
    ],
    highlights: [
      'Start with childhood and family traditions',
      'Ask about songs, recipes and first jobs',
      'Follow up with “what happened next?”',
      'Keep answers safe in your family library',
    ],
  },

  '/guides/questions-to-ask-your-parents-about-their-life': {
    eyebrow: 'Questions to ask',
    title: 'Questions to ask your parents about their life.',
    lead: 'A list of warm, specific prompts to help your parents tell the stories you have never heard.',
    introTitle: 'Start a conversation, not an interview.',
    paragraphs: [
      'Pick a relaxed moment and ask one question at a time. You can record the answer as a voice note or write it down together later.',
      'Try prompts about childhood: what Sunday dinner looked like, what kind of kid they were, their first job, how they met, and the family stories that still make everyone laugh.',
      'StoryBook has 46 ready-made questions you can send directly to parents and grandparents, so nothing gets lost in a chat thread.',
    ],
    highlights: [
      'Ask one question at a time',
      'Record voice notes or write answers later',
      'Save photos alongside each story',
      'Send questions easily through StoryBook',
    ],
  },

  '/guides/remembrance': {
    eyebrow: 'Remembrance',
    title: 'Remembering someone, together.',
    lead: 'Ways to celebrate a life by gathering the stories and voices of the people who knew them.',
    introTitle: 'A gentle way to hold on to the details.',
    paragraphs: [
      'When someone dies, the small details often come back through other people: a phrase they always used, a meal they cooked, a habit that made them who they were.',
      'Create a Loved Ones page and invite family to add memories, photos and voice notes. Over time it becomes a shared place of remembrance that everyone can revisit.',
    ],
    highlights: [
      'Invite family near and far to contribute',
      'Collect stories, photos and voice notes',
      'Keep everything private to your family',
      'Print a Memory Book as a lasting keepsake',
    ],
  },

  '/guides/time-capsules-and-legacy': {
    eyebrow: 'Time capsules and legacy',
    title: 'Leave a message for a future date.',
    lead: 'How to create a time capsule that opens on a birthday, anniversary or milestone years from now.',
    introTitle: 'Write today for the family of tomorrow.',
    paragraphs: [
      'Think about who will open the capsule and what you want them to know. Include a letter, favourite photos and a voice note, and choose a date that has meaning.',
      'StoryBook time capsules stay sealed until the day you pick, when everyone in the family can open them together.',
    ],
    highlights: [
      'Pick a meaningful opening date',
      'Add letters, photos and voice notes',
      'Create capsules for children or grandchildren',
      'Open together with the whole family',
    ],
  },

  '/guides/gifts-and-occasions': {
    eyebrow: 'Gifts and occasions',
    title: 'Turn family memories into gifts people keep.',
    lead: 'Ideas for birthdays, anniversaries, weddings and holidays using photos and stories your family already has.',
    introTitle: 'Something more personal than another shop-bought gift.',
    paragraphs: [
      'A Memory Book of a parent’s stories, a canvas of a favourite family photo or a time capsule for a newborn are gifts that carry real meaning.',
      'Use StoryBook to collect the memories and photos first, then order a printed book or canvas delivered straight to your door.',
    ],
    highlights: [
      'Memory Books from 24 to 48 pages',
      'Canvas and acrylic prints in a range of sizes',
      'Premium families save 10% on prints',
      'Delivery to 20 countries',
    ],
  },

  '/guides/family-history': {
    eyebrow: 'Family history',
    title: 'Simple steps to begin your family history.',
    lead: 'Start with what you already know, then fill in the gaps with relatives and old photos.',
    introTitle: 'Every family tree begins with one conversation.',
    paragraphs: [
      'Write down the names, dates and places you are sure about, starting with yourself and working backwards. Then ask older relatives about the branches you are unsure of.',
      'Scan photos, certificates and letters as you go. Save the stories and voices behind them in StoryBook alongside your research so the facts and the people stay connected.',
    ],
    highlights: [
      'Start with close family and work backwards',
      'Record conversations with older relatives',
      'Scan photos and documents to keep them safe',
      'Link each person to a Loved Ones page',
    ],
  },
};

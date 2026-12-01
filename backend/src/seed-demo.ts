import bcrypt from 'bcryptjs';
import { connectDb } from './config/db.js';
import { User } from './models/User.js';
import { Family } from './models/Family.js';
import { Memory } from './models/Memory.js';
import { LovedOne } from './models/LovedOne.js';
import { Album } from './models/Album.js';
import { Timeline } from './models/Timeline.js';
import { Capsule } from './models/Capsule.js';
import { LibraryPhoto } from './models/LibraryPhoto.js';
import { FamilyQuestion } from './models/FamilyQuestion.js';

const DAY = 86_400_000;

function daysAgo(days: number) {
  return new Date(Date.now() - days * DAY);
}

function yearsFromNow(years: number) {
  const date = new Date();
  date.setFullYear(date.getFullYear() + years);
  return date;
}

async function main() {
  await connectDb();

  const owner = await User.findOne({ email: 'keyur@gmail.com' });
  if (!owner) {
    console.log('Demo account keyur@gmail.com was not found. Create it first, then run the seed again.');
    process.exit(0);
  }

  const family = await Family.findOne({ owner: owner._id });
  if (!family) {
    console.log('No family found for the demo account.');
    process.exit(0);
  }

  const existing = await Memory.countDocuments({ family: family._id });
  if (existing > 0) {
    console.log(`The demo family already has ${existing} memories. Leaving it untouched.`);
    process.exit(0);
  }

  family.name = 'The Dwarka Family';
  await family.save();

  let radha = await User.findOne({ email: 'radha@dwarka.family' });
  if (!radha) {
    radha = await User.create({
      name: 'Radha',
      email: 'radha@dwarka.family',
      passwordHash: await bcrypt.hash(`demo-${Math.random().toString(36).slice(2)}`, 10),
      onboardingCompleted: true,
      familyId: family._id,
    });
  }

  const alreadyMember = family.members.some((member) => String(member.user) === String(radha!._id));
  if (!alreadyMember) {
    family.members.push({ user: radha._id, role: 'Member', joinedAt: daysAgo(24) });
    await family.save();
  }
  await User.findByIdAndUpdate(radha._id, { familyId: family._id });

  const flute = await Memory.create({
    family: family._id,
    owner: radha._id,
    authorName: radha.name,
    title: 'The flute at the Yamuna',
    body:
      'Every evening the cows came home before the flute stopped. The whole village seemed to hold its breath. Even the river looked different when Krishna played.',
    photos: ['/krishna/krishna-flute-vrindavan.jpg'],
    hearts: [owner._id],
    comments: [
      {
        user: owner._id,
        name: owner.name,
        body: 'The calves always knew the tune before we did.',
        createdAt: daysAgo(0.5),
      },
    ],
    createdAt: daysAgo(1),
  });

  await Memory.create({
    family: family._id,
    owner: owner._id,
    authorName: owner.name,
    title: 'The day Govardhan rose',
    body:
      'The sky turned black and the rain would not stop. Krishna told us to come under the hill, and then he lifted it with one hand. Nobody spoke for a long time after.',
    photos: ['/krishna/krishna-govardhan.jpg'],
    hearts: [radha._id],
    createdAt: daysAgo(3),
  });

  const firstMorning = await Memory.create({
    family: family._id,
    owner: radha._id,
    authorName: radha.name,
    title: 'Nanda’s first morning',
    body:
      'Nanda carried him through the whole village before the sun was properly up. He wanted everyone to see the child. Yashoda pretended to be cross and followed with the blanket.',
    photos: ['/krishna/krishna-nanda-yashoda-baby.jpg'],
    hearts: [owner._id, radha._id],
    createdAt: daysAgo(6),
  });

  await Memory.create({
    family: family._id,
    owner: owner._id,
    authorName: owner.name,
    title: "There's a meal that just takes you straight back home. What is it?",
    body:
      'For me it is a bowl of warm milk and rice, with a little butter melting on top. Yashoda’s kitchen always smelled of it. No feast in Dwarka has ever tasted quite the same.',
    photos: [],
    source: 'question',
    question: "There's a meal that just takes you straight back home, isn't there. What is it?",
    hearts: [radha._id],
    createdAt: daysAgo(0.25),
  });

  await Memory.create({
    family: family._id,
    owner: radha._id,
    authorName: radha.name,
    title: 'The garden in spring',
    body:
      'The marigolds came out all at once that year. Radha said the garden was showing off. Krishna said it was only trying to keep up with her.',
    photos: ['/krishna/krishna-radha-spring.jpg'],
    hearts: [owner._id],
    createdAt: daysAgo(9),
  });

  await LovedOne.create({
    family: family._id,
    createdBy: radha._id,
    name: 'Krishna',
    relationship: 'The one we remember',
    birthDate: 'Mathura',
    deathDate: '',
    photo: '/krishna/krishna-peacock-portrait.jpg',
    earlyYears:
      'Born at midnight in Mathura, then carried across the Yamuna to Vrindavan. Nanda and Yashoda raised him among the cows, the gopis and the dust of the village. The butter never stayed in the pot for long.',
    importantMoments:
      'He lifted Govardhan on one finger to shelter the village from the storm. He played his flute by the Yamuna every evening. He stood beside Arjuna at Kurukshetra and spoke the words the world still repeats.',
    specialMemories:
      'The flute. The peacock feather. The way the calves ran to him before the music even started. The village always said you could hear him smiling.',
    whoTheyAre:
      'Mischievous as a child, steady as a friend, and impossible to forget. He belonged to everyone who came to him, and he never asked anyone to be anyone else.',
  });

  await LovedOne.create({
    family: family._id,
    createdBy: owner._id,
    name: 'Radha',
    relationship: 'His beloved',
    birthDate: 'Vrindavan',
    deathDate: '',
    photo: '/krishna/krishna-radha-spring.jpg',
    earlyYears:
      'Radha grew up in Vrindavan, in the shade of the same trees and beside the same river. The village remembers her laughter before it remembers anything else.',
    importantMoments:
      'She met Krishna in the garden, and the whole village knew before either of them said a word. Their story is still told in every season of Vrindavan.',
    specialMemories:
      'The marigolds. The first monsoon. The way she could finish his sentences before he had thought of them.',
    whoTheyAre:
      'Graceful, quick-witted and quietly certain. Radha never needed to raise her voice to be heard, and she never let a story lose its truth.',
  });

  await Album.create({
    family: family._id,
    createdBy: radha._id,
    title: 'Vrindavan days',
    description: 'The river, the cows, the flute, and the people who followed it.',
    cover: '/krishna/krishna-flute-vrindavan.jpg',
    photos: [
      { url: '/krishna/krishna-flute-vrindavan.jpg', caption: 'The flute at the Yamuna', date: 'Every evening' },
      { url: '/krishna/krishna-with-cow.jpg', caption: 'The calves always came first', date: 'Spring' },
      { url: '/krishna/krishna-radha-spring.jpg', caption: 'The garden in bloom', date: 'Spring' },
      { url: '/krishna/krishna-peacock-portrait.jpg', caption: 'The feather in his crown', date: 'Always' },
    ],
  });

  await Album.create({
    family: family._id,
    createdBy: owner._id,
    title: 'The Govardhan festival',
    description: 'A festival day, a mountain, and a village that still remembers.',
    cover: '/krishna/krishna-govardhan.jpg',
    photos: [
      { url: '/krishna/krishna-govardhan.jpg', caption: 'The day the mountain rose', date: 'The monsoon' },
      { url: '/krishna/krishna-flute-player.jpg', caption: 'A quiet afternoon', date: 'After the storm' },
    ],
  });

  await Timeline.create({
    family: family._id,
    createdBy: owner._id,
    title: 'The life of Krishna',
    events: [
      { title: 'Krishna is born', date: '01 · Mathura', place: 'Mathura', description: 'Born at midnight, to Devaki and Vasudeva, in a prison under the rain.', photo: '' },
      { title: 'On Nanda’s shoulders', date: '02 · Vrindavan', place: 'Vrindavan', description: 'Carried through the village on his first morning for everyone to see.', photo: '/krishna/krishna-nanda-yashoda-baby.jpg' },
      { title: 'The flute by the Yamuna', date: '03 · Every evening', place: 'The Yamuna', description: 'The cows return, the gopis listen, and the village goes quiet.', photo: '/krishna/krishna-flute-vrindavan.jpg' },
      { title: 'Govardhan rises', date: '04 · The monsoon', place: 'Braj', description: 'One finger, one mountain, and every family underneath it.', photo: '/krishna/krishna-govardhan.jpg' },
      { title: 'The feather in his crown', date: '05 · Always', place: 'Vrindavan', description: 'The peacock feather, the smile, the stories that never end.', photo: '/krishna/krishna-peacock-portrait.jpg' },
      { title: 'The garden in spring', date: '06 · Spring', place: 'Vrindavan', description: 'Radha among the marigolds, and the whole village pretending not to watch.', photo: '/krishna/krishna-radha-spring.jpg' },
    ],
  });

  await Capsule.create({
    family: family._id,
    createdBy: radha._id,
    title: 'For the next generation',
    letter:
      'If you are reading this, the stories have travelled further than we have. Keep the small things: the sound of the flute, the smell of the rain, the way the village gathered.\n\nBe brave in the small things. Come home when you need to. The door is always open and there is always too much food.\n\nWith love,\nRadha',
    photos: ['/krishna/krishna-flute-player.jpg'],
    openAt: yearsFromNow(2),
  });

  await Capsule.create({
    family: family._id,
    createdBy: owner._id,
    title: 'The house before the storm',
    letter:
      'We nearly left before the rain started. The sky was the wrong colour, and the cows would not settle.\n\nThen the flute started, and nobody moved. If you are reading this, we made it through. Look around. Put the kettle on.',
    photos: ['/krishna/krishna-peacock-portrait.jpg', '/krishna/krishna-govardhan.jpg'],
    openAt: daysAgo(30),
  });

  await LibraryPhoto.insertMany([
    { family: family._id, createdBy: radha._id, photo: '/krishna/krishna-flute-vrindavan.jpg', caption: 'The flute at the Yamuna', folder: 'Vrindavan', createdAt: daysAgo(20) },
    { family: family._id, createdBy: radha._id, photo: '/krishna/krishna-with-cow.jpg', caption: 'The calves always came first', folder: 'Vrindavan', createdAt: daysAgo(19) },
    { family: family._id, createdBy: owner._id, photo: '/krishna/krishna-radha-spring.jpg', caption: 'The garden in bloom', folder: 'The family', createdAt: daysAgo(18) },
    { family: family._id, createdBy: owner._id, photo: '/krishna/krishna-nanda-yashoda-baby.jpg', caption: 'Nanda’s first morning', folder: 'The family', createdAt: daysAgo(17) },
    { family: family._id, createdBy: radha._id, photo: '/krishna/krishna-peacock-portrait.jpg', caption: 'The peacock feather', folder: 'Vrindavan', createdAt: daysAgo(16) },
    { family: family._id, createdBy: owner._id, photo: '/krishna/krishna-govardhan.jpg', caption: 'Festival of Govardhan', folder: 'Braj', createdAt: daysAgo(15) },
    { family: family._id, createdBy: radha._id, photo: '/krishna/krishna-flute-player.jpg', caption: 'The flute at dusk', folder: 'Vrindavan', createdAt: daysAgo(14) },
  ]);

  await FamilyQuestion.create([
    {
      family: family._id,
      createdBy: owner._id,
      prompt: 'What was the street you grew up on like on a summer evening?',
      chapter: 'Growing Up',
      askedTo: 'Radha',
      createdAt: daysAgo(2),
    },
    {
      family: family._id,
      createdBy: radha._id,
      prompt: 'What did your family do on Sunday afternoons?',
      chapter: 'Music & Hobbies',
      askedTo: 'Keyur',
      answer:
        'We followed the flute. Wherever Krishna went, the village went too. Those afternoons never felt like they were wasted.',
      answeredBy: owner._id,
      answeredByName: owner.name,
      answeredAt: daysAgo(1),
      createdAt: daysAgo(5),
    },
    {
      family: family._id,
      createdBy: owner._id,
      prompt: 'Which story does the family always ask you to tell again?',
      chapter: 'The Stories We Retell',
      askedTo: 'Keyur',
      answer:
        'The one about Govardhan. Every time I tell it, the mountain gets a little bigger and the rain gets a little louder, and every time we all go quiet at the same place.',
      answeredBy: owner._id,
      answeredByName: owner.name,
      answeredAt: daysAgo(1),
      createdAt: daysAgo(4),
    },
  ]);

  console.log(`Demo seeded for ${family.name}: memories, loved ones, albums, timeline, capsules, library and questions.`);
  console.log(`Main memory id: ${flute._id}; first morning memory: ${firstMorning._id}`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

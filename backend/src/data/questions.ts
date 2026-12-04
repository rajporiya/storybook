export type QuestionChapter = {
  chapter: string;
  questions: string[];
};

export const QUESTION_BANK: QuestionChapter[] = [
  {
    chapter: 'Growing Up',
    questions: [
      'What was the street you grew up on like on a summer evening?',
      'Who was your closest friend as a child, and what did you do together?',
      'What did your bedroom look like when you were ten?',
      'What is the first home you can remember, and what did it smell like?',
      'What was a small rule in your house that felt enormous at the time?',
    ],
  },
  {
    chapter: 'Holidays & Traditions',
    questions: [
      'Which holiday did your family make the biggest fuss about?',
      'What tradition have you kept that started with your grandparents?',
      'What did a normal birthday look like when you were young?',
      'Where did your family go on holiday, and what do you remember most?',
      'Is there a tradition you dropped that you secretly miss?',
    ],
  },
  {
    chapter: 'Around the Table',
    questions: [
      "There's a meal that just takes you straight back home, isn't there. What is it?",
      'Who taught you to cook, and what was the first thing you made?',
      'What was said at the table that would never be said anywhere else?',
      'What is a family recipe that exists only in someone\u2019s memory?',
      'Who always sat where at the dinner table, and why?',
    ],
  },
  {
    chapter: 'Love & Relationships',
    questions: [
      'How did you know it was love?',
      'What did your parents get right about being together?',
      'Who was the first person to break your heart, and what did you learn?',
      'What is the kindest thing anyone in the family has done for you?',
      'What do you still do because someone you loved did it first?',
    ],
  },
  {
    chapter: 'Life Lessons',
    questions: [
      'What advice did you ignore, only to find out later it was right?',
      'What is something you are still learning?',
      'What would you tell your twenty-year-old self if you could?',
      'What mistake turned out to be the beginning of something good?',
    ],
  },
  {
    chapter: 'The Stories We Retell',
    questions: [
      'Which story does the family always ask you to tell again?',
      'What is the funniest thing that ever happened on a family day out?',
      'What is a rumour about our family that turned out to be true?',
      'Who in the family was the biggest character, and what did they do?',
    ],
  },
  {
    chapter: 'Work & Purpose',
    questions: [
      'What was your first job, and what did it teach you?',
      'What did you want to be when you were little?',
      'What piece of work are you proudest of?',
      'What did your parents do for a living, and did you understand it as a child?',
    ],
  },
  {
    chapter: 'Adventures & Travel',
    questions: [
      'What is the farthest you have ever been from home?',
      'What journey do you wish you could take again?',
      'What is the best thing you have ever eaten on a trip?',
      'What place feels like it belongs to your family?',
    ],
  },
  {
    chapter: 'Only You Would Know',
    questions: [
      'What is something about you that would surprise the family?',
      'What do you do when nobody is watching?',
      'What is a smell that makes you feel safe?',
      'What is one thing you have never told anyone in this family?',
      'What do you hope someone asks you about one day?',
    ],
  },
  {
    chapter: 'Music & Hobbies',
    questions: [
      'What song always makes you think of home?',
      'What was the first record, tape or CD you bought?',
      'How did your family spend Sunday afternoons?',
      'What hobby did you have that everyone else thought was odd?',
      'Whose laugh can you hear in your head right now?',
    ],
  },
];

export const ALL_QUESTIONS = QUESTION_BANK.flatMap((group) => group.questions);

export function questionOfTheDay(seed: string, offset = 0) {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1000003;
  }
  const day = Math.floor(Date.now() / 86_400_000);
  const index = (hash + day + offset) % ALL_QUESTIONS.length;
  const prompt = ALL_QUESTIONS[index];
  const group = QUESTION_BANK.find((entry) => entry.questions.includes(prompt));
  return { prompt, chapter: group?.chapter ?? 'Growing Up', index };
}

import { Container, Box, Typography, Grid, Card, CardContent, Chip, Button, Stack } from '@mui/material';

const questions = [
  'Picture Sunday dinner when you were growing up. What was it like?',
  'Take yourself back to school for a second. What kind of kid were you?',
  'There’s always a song that brings someone straight to mind. Which one, and who?',
  'Every family came from somewhere before here. Do you know where ours started?',
  'You never quite forget the first proper job. What was yours?',
  'Every family’s got something that would completely baffle an outsider. What’s ours?',
  'There’s usually one thing that still makes everyone laugh years later. What happened?',
  'If you could sit down with yourself at twenty, what would you say?',
  'There’s usually one love story in a family worth holding onto. Whose is ours?',
  'Tell us something about this family that would surprise most people.',
  'Most families have a recipe that’s been quietly handed down. Do we have one?',
  'Before life happened, you had a plan. What did you tell people you wanted to be?',
];

const chapters = ['Growing Up', 'Holidays & Traditions', 'Around the Table', 'Love & Relationships', 'Life Lessons', 'The Stories We Retell', 'Work & Purpose', 'Adventures & Travel', 'Only You Would Know', 'Music & Hobbies'];

export function QuestionsSection() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#f8fafc' }}>
      <Container maxWidth="lg">
        <Chip label="Questions" sx={{ mb: 2, backgroundColor: '#f1f5f9', color: '#475569' }} />
        <Typography variant="h3" sx={{ color: '#111827', mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Not sure where to start? Send them a question.
        </Typography>
        <Typography sx={{ color: '#475569', mb: 4, maxWidth: 760, lineHeight: 1.7 }}>
          Pick one of 46 ready-made questions, on the website or in the StoryBook app, and send it to Mum, Grandad or anyone in the family. They answer in their own words, and it lands in My Family.
        </Typography>
        <Grid container spacing={2} sx={{ mb: 4 }}>
          {questions.map((q) => (
            <Grid item xs={12} sm={6} md={4} key={q}>
              <Card variant="outlined" sx={{ height: '100%', borderRadius: 2, backgroundColor: '#fff' }}>
                <CardContent>
                  <Typography variant="body2" sx={{ color: '#111827', fontStyle: 'italic' }}>{q}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
        <Typography variant="h6" sx={{ color: '#111827', mb: 2 }}>The 10 chapters</Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 3 }}>
          {chapters.map((c) => <Chip key={c} label={c} variant="outlined" sx={{ borderColor: '#cbd5e1', color: '#475569' }} />)}
        </Box>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
          <Button variant="contained" href="/signup" sx={{ backgroundColor: '#475569', textTransform: 'none' }}>Download on the App Store</Button>
          <Button variant="outlined" href="/signup" sx={{ color: '#475569', borderColor: '#475569', textTransform: 'none' }}>Get it on Google Play</Button>
          <Button href="/guides/questions-to-ask-your-parents-about-their-life" sx={{ color: '#475569', textTransform: 'none' }}>More questions to ask →</Button>
        </Stack>
      </Container>
    </Box>
  );
}

import { Container, Box, Typography, Grid, Card, CardContent, CardMedia, Chip, Button } from '@mui/material';

const stories = [
  { title: 'My 8th birthday', tag: 'Childhood', author: 'Monica Elena Codrescu · Daughter, sister and wife', img: 'https://picsum.photos/seed/story1/600/400' },
  { title: 'Rest in Peace, Oma.', tag: 'Family', author: 'Gülin Langbroek · Sister, Daughter, Actor', img: 'https://picsum.photos/seed/story2/600/400' },
  { title: 'Where his childhood found its way to our family', tag: 'Family', author: 'Sian · Mother of 2', img: 'https://picsum.photos/seed/story3/600/400' },
  { title: 'A tribute to Grandma June Bug', tag: 'Family', author: 'Nicole Zechmann', img: 'https://picsum.photos/seed/story4/600/400' },
  { title: 'The Day I Became a Dad', tag: 'Family', author: 'Isaiah Sanders', img: 'https://picsum.photos/seed/story5/600/400' },
];

export function OurStoriesSection() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#f8fafc' }}>
      <Container maxWidth="lg">
        <Chip label="Our Stories · Public" sx={{ mb: 2, backgroundColor: '#f1f5f9', color: '#475569' }} />
        <Typography variant="h3" sx={{ color: '#111827', mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Real stories from real families.
        </Typography>
        <Typography sx={{ color: '#475569', mb: 4, maxWidth: 760, lineHeight: 1.7 }}>
          Our Stories is the public side of StoryBook. Anyone can read it free, without an account, and you choose which of your stories go on it.
        </Typography>
        <Grid container spacing={3}>
          {stories.map((s, i) => (
            <Grid item xs={12} sm={6} md={i === 0 ? 6 : 3} key={s.title}>
              <Card elevation={2} sx={{ height: '100%', borderRadius: 3, overflow: 'hidden' }}>
                <CardMedia component="img" height={i === 0 ? 260 : 180} image={s.img} alt={s.title} />
                <CardContent>
                  <Chip label={s.tag} size="small" sx={{ mb: 1, backgroundColor: '#f1f5f9', color: '#475569' }} />
                  <Typography variant="h6" sx={{ color: '#111827', fontWeight: 600 }}>{s.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{s.author}</Typography>
                  {i === 0 && <Button size="small" sx={{ mt: 1, color: '#475569', textTransform: 'none' }}>Read story →</Button>}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mt: 3 }}>
          {['Family', 'Food & Recipes', 'Childhood', 'Love', 'Life Lessons', 'Traditions', 'Travel'].map((t) => (
            <Chip key={t} label={t} variant="outlined" sx={{ borderColor: '#cbd5e1', color: '#475569' }} />
          ))}
        </Box>
        <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
          <Button variant="contained" href="/signup" sx={{ backgroundColor: '#475569', textTransform: 'none' }}>Share Your Story</Button>
          <Button variant="outlined" href="/stories" sx={{ color: '#475569', borderColor: '#475569', textTransform: 'none' }}>Read Our Stories</Button>
        </Box>
      </Container>
    </Box>
  );
}

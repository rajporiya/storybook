import { Container, Box, Typography, Grid, Card, CardContent, Avatar } from '@mui/material';
import FormatQuoteIcon from '@mui/icons-material/FormatQuote';

const testimonials = [
  {
    quote: 'I recently lost my dad, so this book became incredibly special. It captured the essence of him and the life he lived. Our family will treasure it for years to come.',
    name: 'Andrea',
    place: 'Dudley, United Kingdom',
    img: 'https://picsum.photos/seed/t1/400/500',
  },
  {
    quote: 'I walked past my dad’s room and caught him looking through his memory book again. That’s the third time this week. StoryBook helped me turn years of photos into something he genuinely treasures.',
    name: 'Alison',
    place: 'Nevada, United States',
    img: 'https://picsum.photos/seed/t2/400/500',
  },
  {
    quote: 'In my case, I have external hard drives full of photos I never get to see, but StoryBook finally gave those memories a place where they can be easily enjoyed and shared.',
    name: 'Nicole',
    place: 'Nampa, United States',
    img: 'https://picsum.photos/seed/t3/400/500',
  },
];

export function Testimonials() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#fff' }}>
      <Container maxWidth="lg">
        <Typography variant="overline" sx={{ color: '#8b6f47', fontWeight: 700 }}>In their own words.</Typography>
        <Typography variant="h3" sx={{ color: '#2b2014', mb: 4, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Real families on what it meant to finally give their memories a home.
        </Typography>
        <Grid container spacing={3}>
          {testimonials.map((t) => (
            <Grid item xs={12} md={4} key={t.name}>
              <Card elevation={2} sx={{ height: '100%', borderRadius: 3, overflow: 'hidden' }}>
                <img src={t.img} alt={t.name} style={{ width: '100%', height: 220, objectFit: 'cover' }} />
                <CardContent>
                  <FormatQuoteIcon sx={{ color: '#c9b99a' }} />
                  <Typography variant="body1" sx={{ fontStyle: 'italic', color: '#2b2014', mb: 2 }}>{t.quote}</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar sx={{ bgcolor: '#5a4630' }}>{t.name[0]}</Avatar>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{t.place}</Typography>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>
    </Box>
  );
}

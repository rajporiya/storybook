import { Container, Box, Typography, Link, Grid, Divider } from '@mui/material';

export function Footer() {
  const cols = [
    {
      title: 'Product',
      links: ['How It Works', 'All Features', 'Memory Books', 'Canvas Prints', 'Acrylic Prints', 'Pricing', 'Why StoryBook Exists'],
    },
    {
      title: 'Features',
      links: ['My Family feed', 'Family questions', 'Loved Ones', 'Photo albums', 'Family timeline', 'Time capsules', 'Family library', 'Voice notes', 'Invite family', 'Writing help', 'Our Stories'],
    },
    {
      title: 'Discover',
      links: ['Our Stories', 'Browse by topic', 'Family stories', 'Food and Recipes stories', 'Childhood stories', 'Love stories'],
    },
    {
      title: 'Guides',
      links: ['All guides', 'Photos and archives', 'Voices and stories', 'Questions to ask', 'Remembrance', 'Time capsules and legacy'],
    },
  ];
  return (
    <Box sx={{ backgroundColor: '#111827', color: '#f8fafc', mt: 8, pt: 6, pb: 4 }}>
      <Container maxWidth="lg">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <Typography variant="h5" sx={{ fontFamily: 'Fraunces, Georgia, serif', fontWeight: 700 }}>StoryBook</Typography>
        </Box>
        <Typography sx={{ mb: 4, color: '#f1f5f9', maxWidth: 480 }}>
          Your family's greatest stories. Told together. A private space for the people you invite, a public feed for the stories you choose to share, and prints made from your family's photos.
        </Typography>
        <Grid container spacing={4}>
          {cols.map((c) => (
            <Grid item xs={6} md={3} key={c.title}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>{c.title}</Typography>
              {c.links.map((l) => (
                <Typography key={l} variant="body2" sx={{ mb: 0.75, color: '#f1f5f9' }}>
                  <Link href="#" underline="hover" color="inherit">{l}</Link>
                </Typography>
              ))}
            </Grid>
          ))}
        </Grid>
        <Divider sx={{ my: 4, borderColor: 'rgba(255,255,255,0.15)' }} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Typography variant="body2" sx={{ color: '#f1f5f9' }}>© 2026 StoryBook™. All rights reserved.</Typography>
          <Box sx={{ display: 'flex', gap: 3 }}>
            {['Privacy Policy', 'Terms and Conditions', 'support@storybook.com'].map((l) => (
              <Link key={l} href="#" color="inherit" underline="hover" variant="body2">{l}</Link>
            ))}
          </Box>
        </Box>
      </Container>
    </Box>
  );
}

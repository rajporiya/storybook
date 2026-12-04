import { Container, Box, Typography, Button, Stack, Chip } from '@mui/material';
export function Hero() {
  return (
    <Box sx={{ background: 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)', py: { xs: 6, md: 10 } }}>
      <Container maxWidth="lg">
        <Box sx={{ textAlign: 'center', maxWidth: 820, mx: 'auto' }}>
          <Typography variant="h2" sx={{ fontWeight: 700, color: '#111827', mb: 2, fontSize: { xs: '2.2rem', md: '3.4rem' } }}>
            Every family has a story worth sharing.
          </Typography>
          <Typography variant="h6" sx={{ color: '#475569', mb: 4, fontWeight: 400 }}>
            Photos sit on phones. Stories stay in your head. Voices fade. This is where families share the moments that matter.
          </Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center" sx={{ mb: 3 }}>
            <Button variant="contained" size="large" href="/signup" sx={{ backgroundColor: '#475569', textTransform: 'none', px: 4, py: 1.5, '&:hover': { backgroundColor: '#111827' } }}>
              Share Your Story
            </Button>
            <Button variant="outlined" size="large" href="#how" sx={{ color: '#475569', borderColor: '#475569', textTransform: 'none', px: 4, py: 1.5 }}>
              See how it works
            </Button>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center" sx={{ mb: 4 }}>
            {['Free to start, no card needed', 'Private to the family you invite', 'On iPhone, Android and the web'].map((t) => (
              <Chip key={t} label={t} variant="outlined" sx={{ borderColor: '#cbd5e1', color: '#475569' }} />
            ))}
          </Stack>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Typography variant="body2" sx={{ color: '#64748b' }}>As featured in</Typography>
            <Chip label="Family Tree Magazine" sx={{ backgroundColor: '#f1f5f9' }} />
            <Chip label="The Family Histories Podcast" sx={{ backgroundColor: '#f1f5f9' }} />
          </Box>
        </Box>
      </Container>
    </Box>
  );
}

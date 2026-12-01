import { Container, Box, Typography, Button, Stack } from '@mui/material';

export function FinalCTA() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#2b2014', color: '#f5f0e8' }}>
      <Container maxWidth="md" sx={{ textAlign: 'center' }}>
        <Typography variant="h3" sx={{ mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' }, fontFamily: 'Fraunces, Georgia, serif' }}>
          Share a memory that lives on.
        </Typography>
        <Typography sx={{ mb: 3, color: '#e8ddc8', lineHeight: 1.7 }}>
          Free to start, no card needed, with unlimited albums, timelines, capsules and loved ones. Premium is £3.99 a month for the whole family, not per person.
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center" sx={{ mb: 3 }}>
          <Button variant="contained" href="/signup" sx={{ backgroundColor: '#fbf6ec', color: '#2b2014', textTransform: 'none', px: 4, py: 1.5, '&:hover': { backgroundColor: '#e8ddc8' } }}>
            Start For Free
          </Button>
          <Button variant="outlined" href="/pricing" sx={{ color: '#fbf6ec', borderColor: '#fbf6ec', textTransform: 'none', px: 4, py: 1.5 }}>
            See pricing
          </Button>
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="center">
          <Button variant="text" href="#" sx={{ color: '#e8ddc8', textTransform: 'none' }}>Download on the App Store</Button>
          <Button variant="text" href="#" sx={{ color: '#e8ddc8', textTransform: 'none' }}>Get it on Google Play</Button>
        </Stack>
      </Container>
    </Box>
  );
}

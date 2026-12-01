import { Container, Box, Typography, Grid, Card, CardContent, List, ListItem, ListItemIcon, ListItemText, Chip } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

export function AlbumsSection() {
  const albumDoes = [
    'Upload in one go. Add a whole batch of photos and videos at once. iPhone photos are converted for you.',
    'A date, written your way. Something as loose as ‘Summer 1994’ works.',
    'The story under every photo. The family adds what they remember, in writing or as a voice note.',
    'Tag the people in it. The album then appears on their Loved Ones page.',
  ];
  const library = [
    'Every photo and video you add to it, sorted into folders like ‘Holiday 2026’',
    'Photos you add while designing a book or print wait in ‘Uncategorised’',
    'Pick from it for any album, timeline moment, capsule or print',
  ];
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#fff' }}>
      <Container maxWidth="lg">
        <Chip label="Albums and Library" sx={{ mb: 2, backgroundColor: '#e8ddc8', color: '#5a4630' }} />
        <Typography variant="h3" sx={{ color: '#2b2014', mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Photos with the story still attached.
        </Typography>
        <Typography sx={{ color: '#5a4630', mb: 4, maxWidth: 760, lineHeight: 1.7 }}>
          Gather the photos from one chapter of life into an album, then let the family add what a picture can’t say. Albums are unlimited on every plan.
        </Typography>
        <Grid container spacing={4} alignItems="center" sx={{ mb: 4 }}>
          <Grid item xs={12} md={6}>
            <Card elevation={2} sx={{ borderRadius: 3, overflow: 'hidden' }}>
              <img src="https://picsum.photos/seed/garden/800/500" alt="Album photo" style={{ width: '100%', display: 'block' }} />
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">Dante’s family</Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Title: Me and my sister in the garden</Typography>
                <Typography variant="body2">When was this? May 2013</Typography>
                <Typography variant="body2">The Story: Mum’s favourite photo of us.</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="h5" sx={{ color: '#2b2014', mb: 2, fontFamily: 'Fraunces, Georgia, serif' }}>What albums do</Typography>
            <List>
              {albumDoes.map((x) => (
                <ListItem key={x} disableGutters>
                  <ListItemIcon sx={{ minWidth: 32 }}><CheckIcon color="success" /></ListItemIcon>
                  <ListItemText primary={x} />
                </ListItem>
              ))}
            </List>
          </Grid>
        </Grid>
        <Card variant="outlined" sx={{ borderRadius: 3, p: 2, backgroundColor: '#fbf6ec' }}>
          <Typography variant="h5" sx={{ color: '#2b2014', mb: 1, fontFamily: 'Fraunces, Georgia, serif' }}>One Library for the whole family.</Typography>
          <Typography sx={{ color: '#5a4630', mb: 2 }}>What goes in it</Typography>
          <List>
            {library.map((x) => (
              <ListItem key={x} disableGutters>
                <ListItemIcon sx={{ minWidth: 32 }}><CheckIcon color="success" /></ListItemIcon>
                <ListItemText primary={x} />
              </ListItem>
            ))}
          </List>
          <Typography variant="body2" sx={{ color: '#5a4630' }}>Everyone you invite shares it, with 1GB of storage on the free plan and 100GB on Premium.</Typography>
        </Card>
      </Container>
    </Box>
  );
}

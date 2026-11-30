import { Container, Box, Typography, Grid, Card, CardContent, List, ListItem, ListItemIcon, ListItemText, Chip } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

export function VoiceCapsulesSection() {
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#fff' }}>
      <Container maxWidth="lg">
        <Typography variant="overline" sx={{ color: '#8b6f47', fontWeight: 700 }}>Voice notes and Capsules</Typography>
        <Typography variant="h3" sx={{ color: '#2b2014', mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Keep what a photo can’t.
        </Typography>
        <Typography sx={{ color: '#5a4630', mb: 4, maxWidth: 760, lineHeight: 1.7 }}>
          A photo shows you what someone looked like. A voice note keeps how they sounded, and a capsule keeps what you want to say to each other years from now.
        </Typography>
        <Grid container spacing={4} alignItems="center" sx={{ mb: 4 }}>
          <Grid item xs={12} md={6}>
            <Card elevation={2} sx={{ borderRadius: 3, overflow: 'hidden' }}>
              <img src="https://picsum.photos/seed/family/800/500" alt="Voice note" style={{ width: '100%', display: 'block' }} />
              <CardContent>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Me and my mum · May 2011</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="h5" sx={{ color: '#2b2014', mb: 2, fontFamily: 'Fraunces, Georgia, serif' }}>Voice notes</Typography>
            <Typography sx={{ color: '#5a4630', mb: 3, lineHeight: 1.7 }}>
              Record or upload a voice note on album photos, timeline moments, capsules, family memories and Our Stories posts, or reply to a comment out loud. Every recording is converted so it plays on any phone.
            </Typography>
            <Typography variant="body2" sx={{ fontStyle: 'italic', color: '#2b2014', borderLeft: '3px solid #c9b99a', pl: 2 }}>
              “The way my grandmother used to hum when she was cooking… The sound of my mum laughing at her own jokes before she even gets to the punchline.”
            </Typography>
            <Typography variant="caption" sx={{ color: '#8b6f47', mt: 1, display: 'block' }}>Dante Leon, who built StoryBook</Typography>
          </Grid>
        </Grid>
        <Card variant="outlined" sx={{ borderRadius: 3, p: 3, backgroundColor: '#faf7f2' }}>
          <Typography variant="h5" sx={{ color: '#2b2014', mb: 2, fontFamily: 'Fraunces, Georgia, serif' }}>Capsules</Typography>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Typography sx={{ color: '#5a4630', mb: 2, lineHeight: 1.7 }}>
                Fill a capsule with photos, videos, a letter and voice notes, tag the loved ones it’s for and pick the day it opens. Once it’s sealed, it stays shut until then. Unlimited on every plan.
              </Typography>
              <List>
                {['Photos', 'Videos', 'A letter', 'Voice notes', 'Loved ones'].map((x) => (
                  <ListItem key={x} disableGutters>
                    <ListItemIcon sx={{ minWidth: 32 }}><CheckIcon color="success" /></ListItemIcon>
                    <ListItemText primary={x} />
                  </ListItem>
                ))}
              </List>
            </Grid>
            <Grid item xs={12} md={6}>
              <Card sx={{ backgroundColor: '#fff', borderRadius: 2, p: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#2b2014', mb: 1 }}>Inside a capsule</Typography>
                <Typography variant="body2" sx={{ fontStyle: 'italic', color: '#5a4630', mb: 1 }}>Dear future me…</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {['Photos', 'Videos', 'A letter', 'Voice notes', 'Loved ones'].map((x) => (
                    <Chip key={x} label={x} size="small" sx={{ backgroundColor: '#e8ddc8', color: '#5a4630' }} />
                  ))}
                </Box>
                <Typography variant="caption" sx={{ color: '#8b6f47', mt: 2, display: 'block' }}>Sealed until the date you choose</Typography>
              </Card>
            </Grid>
          </Grid>
        </Card>
      </Container>
    </Box>
  );
}

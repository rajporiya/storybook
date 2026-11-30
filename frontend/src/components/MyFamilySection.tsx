import { Container, Box, Typography, Grid, Card, CardContent, List, ListItem, ListItemIcon, ListItemText, Chip } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';

export function MyFamilySection() {
  const features = [
    { title: 'Memories in your own words', desc: 'Write a moment down with up to 10 photos, a video and a voice note. Videos run up to 5 minutes on Free and 15 minutes on Premium.' },
    { title: 'Hearts, comments and voice replies', desc: 'One heart each, threaded comments, and replies you can record instead of typing.' },
    { title: 'Bring everyone in', desc: 'Share one invite link on WhatsApp or by text, or send a personal email invite. There’s no limit on family members, on any plan.' },
    { title: 'Know when it happens', desc: 'Your phone and the website tell you when someone hearts or comments, adds their side of a memory or joins.' },
  ];
  return (
    <Box sx={{ py: { xs: 6, md: 10 }, backgroundColor: '#faf7f2' }}>
      <Container maxWidth="lg">
        <Chip label="My Family · Private" sx={{ mb: 2, backgroundColor: '#e8ddc8', color: '#5a4630' }} />
        <Typography variant="h3" sx={{ color: '#2b2014', mb: 2, fontSize: { xs: '1.9rem', md: '2.6rem' } }}>
          Share it with the people who were there.
        </Typography>
        <Typography sx={{ color: '#5a4630', mb: 4, maxWidth: 760, lineHeight: 1.7 }}>
          My Family is your family’s private space. Everyone you invite can share memories, photos and voice notes, and nobody else can get in. The private feed is on the website and in the iPhone and Android app.
        </Typography>
        <Grid container spacing={4} alignItems="center" sx={{ mb: 4 }}>
          <Grid item xs={12} md={6}>
            <Card elevation={2} sx={{ borderRadius: 3, overflow: 'hidden' }}>
              <img src="https://picsum.photos/seed/snow/800/500" alt="Family memory" style={{ width: '100%', display: 'block' }} />
              <CardContent>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>Dante’s family</Typography>
                <Typography variant="body2" color="text.secondary">She still says she won the snowball fight. · March 2010</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="h5" sx={{ color: '#2b2014', mb: 2, fontFamily: 'Fraunces, Georgia, serif' }}>Remember it differently? Keep both.</Typography>
            <Typography sx={{ color: '#5a4630', mb: 3, lineHeight: 1.7 }}>
              Anyone in the family can add their own version of a memory, in their own words and with up to 10 photos of their own, and each version sits on the same page as its own tab.
            </Typography>
            <Grid container spacing={2}>
              {features.map((f) => (
                <Grid item xs={12} sm={6} key={f.title}>
                  <Card variant="outlined" sx={{ height: '100%', borderRadius: 2 }}>
                    <CardContent>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#2b2014', mb: 0.5 }}>{f.title}</Typography>
                      <Typography variant="body2" color="text.secondary">{f.desc}</Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Grid>
        </Grid>
        <Box sx={{ backgroundColor: '#e8ddc8', borderRadius: 3, p: 3 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#2b2014', mb: 1 }}>Private to your family.</Typography>
          <Typography sx={{ color: '#5a4630', lineHeight: 1.7 }}>
            Only the people you invite can open what is inside. Nothing goes public unless you choose to publish it on Our Stories, only the person who added something can delete it, and there are no ads.
          </Typography>
        </Box>
      </Container>
    </Box>
  );
}
